import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  getArchiveTrendBlueprint,
  getUnitArchiveSamplesForPrediction,
  retrieveArchiveContextForPrompt,
} from './esslceArchive.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const FAST_MODEL = 'gemini-3.5-flash-lite';
const GROUNDED_MODEL = 'gemini-4-hydrogen';
let fastModelCooldownUntil = 0;

function pickFastOrFallbackModel(): {
  model: string;
  thinkingLevel: ThinkingLevel;
  usedFast: boolean;
} {
  if (Date.now() >= fastModelCooldownUntil) {
    return {
      model: FAST_MODEL,
      thinkingLevel: ThinkingLevel.MINIMAL,
      usedFast: true,
    };
  }
  return {
    model: GROUNDED_MODEL,
    thinkingLevel: ThinkingLevel.LOW,
    usedFast: false,
  };
}

function getConfiguredApiKey(): string {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '' || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add it in Settings > Secrets.'
    );
  }
  return apiKey;
}

let cachedAiClient: GoogleGenAI | null = null;
let cachedFastChatClient: GoogleGenAI | null = null;
let cachedApiKey = '';

function resetClientCacheIfNeeded(apiKey: string) {
  if (cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    cachedAiClient = null;
    cachedFastChatClient = null;
  }
}

function createAiClient(): GoogleGenAI {
  const apiKey = getConfiguredApiKey();
  resetClientCacheIfNeeded(apiKey);
  if (!cachedAiClient) {
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
        timeout: 45000,
        retryOptions: {
          attempts: 2,
          initialDelay: 0.25,
          maxDelay: 1.0,
        },
      },
    });
  }
  return cachedAiClient;
}

function createFastChatAiClient(): GoogleGenAI {
  const apiKey = getConfiguredApiKey();
  resetClientCacheIfNeeded(apiKey);
  if (!cachedFastChatClient) {
    cachedFastChatClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
        timeout: 25000,
        retryOptions: {
          attempts: 1,
        },
      },
    });
  }
  return cachedFastChatClient;
}

function unwrapNestedErrorMessage(raw: string): string {
  let current = raw.trim();
  for (let depth = 0; depth < 3; depth++) {
    if (!current.startsWith('{')) break;
    try {
      const parsed = JSON.parse(current) as {
        message?: string;
        error?: { message?: string } | string;
      };
      if (typeof parsed?.error === 'object' && parsed.error?.message) {
        current = parsed.error.message.trim();
      } else if (typeof parsed?.error === 'string') {
        current = parsed.error.trim();
      } else if (typeof parsed?.message === 'string') {
        current = parsed.message.trim();
      } else {
        break;
      }
    } catch {
      break;
    }
  }
  return current;
}

function getErrorMessage(err: unknown): string {
  if (!(err instanceof Error)) {
    return 'An unexpected error occurred while contacting Gemini.';
  }
  const msg = unwrapNestedErrorMessage(err.message);
  if (/API_KEY_INVALID|PERMISSION_DENIED|\b403\b/i.test(msg)) {
    return 'Please check your Gemini API key in the Settings > Secrets panel.';
  }
  if (/RESOURCE_EXHAUSTED|\b429\b|quota/i.test(msg)) {
    return 'API quota reached. Please check your Gemini API key or billing tier in the Settings > Secrets panel.';
  }
  if (
    /\b503\b|UNAVAILABLE|high demand|overloaded|This operation was aborted|AbortError|timed?\s*out/i.test(
      msg
    )
  ) {
    return 'Gemini is briefly experiencing high traffic. Please send your question again in a moment.';
  }
  return msg || 'An unexpected error occurred while contacting Gemini.';
}

function isTransientOverloadError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  return /\b429\b|RESOURCE_EXHAUSTED|rate.?limit|\b503\b|UNAVAILABLE|high demand|overloaded|This operation was aborted|AbortError|timed?\s*out|fetch failed|ECONNRESET/i.test(
    raw
  );
}

function parseJsonLoose(rawText: string): unknown {
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fencedMatch?.[1]?.trim() || trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const objStart = candidate.indexOf('{');
    const objEnd = candidate.lastIndexOf('}');
    if (objStart >= 0 && objEnd > objStart) {
      return JSON.parse(candidate.slice(objStart, objEnd + 1));
    }
    const arrStart = candidate.indexOf('[');
    const arrEnd = candidate.lastIndexOf(']');
    if (arrStart >= 0 && arrEnd > arrStart) {
      return JSON.parse(candidate.slice(arrStart, arrEnd + 1));
    }
    throw new Error('Model response was not valid JSON.');
  }
}

const QUESTION_LIST_SCHEMA = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      source: {
        type: Type.OBJECT,
        properties: {
          fileName: { type: Type.STRING },
          examYear: { type: Type.STRING },
          examRound: { type: Type.STRING },
          pageNumber: { type: Type.STRING },
          originalQuestionNumber: { type: Type.STRING },
          sectionHeader: { type: Type.STRING },
        },
        required: ['pageNumber', 'originalQuestionNumber', 'sectionHeader'],
      },
      question: { type: Type.STRING },
      options: {
        type: Type.OBJECT,
        properties: {
          A: { type: Type.STRING },
          B: { type: Type.STRING },
          C: { type: Type.STRING },
          D: { type: Type.STRING },
        },
        required: ['A', 'B', 'C', 'D'],
      },
      answerKeyReference: { type: Type.STRING },
      correctOption: { type: Type.STRING },
      explanation: { type: Type.STRING },
      subtopic: { type: Type.STRING },
    },
    required: [
      'source',
      'question',
      'options',
      'answerKeyReference',
      'correctOption',
      'explanation',
    ],
  },
};

const SHORT_NOTES_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    overview: { type: Type.STRING },
    sections: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          heading: { type: Type.STRING },
          points: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ['heading', 'points'],
      },
    },
    keyTerms: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          term: { type: Type.STRING },
          definition: { type: Type.STRING },
        },
        required: ['term', 'definition'],
      },
    },
    examTips: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: ['title', 'overview', 'sections', 'keyTerms', 'examTips'],
};

const ASK_PDFS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    answer: { type: Type.STRING },
    citations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: ['answer', 'citations'],
};

const CLASSIFY_ESSLCE_SCHEMA = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      grade: { type: Type.INTEGER },
      unitNumber: { type: Type.INTEGER },
      unitTitle: { type: Type.STRING },
      examYear: { type: Type.STRING },
      examRound: { type: Type.STRING },
      source: {
        type: Type.OBJECT,
        properties: {
          fileName: { type: Type.STRING },
          examYear: { type: Type.STRING },
          examRound: { type: Type.STRING },
          pageNumber: { type: Type.STRING },
          originalQuestionNumber: { type: Type.STRING },
          sectionHeader: { type: Type.STRING },
        },
        required: ['pageNumber', 'originalQuestionNumber', 'sectionHeader'],
      },
      question: { type: Type.STRING },
      options: {
        type: Type.OBJECT,
        properties: {
          A: { type: Type.STRING },
          B: { type: Type.STRING },
          C: { type: Type.STRING },
          D: { type: Type.STRING },
        },
        required: ['A', 'B', 'C', 'D'],
      },
      answerKeyReference: { type: Type.STRING },
      correctOption: { type: Type.STRING },
      explanation: { type: Type.STRING },
      subtopic: { type: Type.STRING },
    },
    required: [
      'grade',
      'unitNumber',
      'unitTitle',
      'examYear',
      'examRound',
      'source',
      'question',
      'options',
      'answerKeyReference',
      'correctOption',
      'explanation',
    ],
  },
};

const PREDICT_2019_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    trendSummary: { type: Type.STRING },
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          question: { type: Type.STRING },
          options: {
            type: Type.OBJECT,
            properties: {
              A: { type: Type.STRING },
              B: { type: Type.STRING },
              C: { type: Type.STRING },
              D: { type: Type.STRING },
            },
            required: ['A', 'B', 'C', 'D'],
          },
          correctOption: { type: Type.STRING },
          explanation: { type: Type.STRING },
          subtopic: { type: Type.STRING },
          trendBasis: { type: Type.STRING },
        },
        required: [
          'question',
          'options',
          'correctOption',
          'explanation',
          'subtopic',
          'trendBasis',
        ],
      },
    },
  },
  required: ['trendSummary', 'questions'],
};

async function startServer() {
  getArchiveTrendBlueprint();
  const app = express();
  // Allow the Android Capacitor WebView to call the hosted API.
  // The browser build remains same-origin; native WebView requests originate from localhost.
  const allowedApiOrigins = new Set([
    'https://localhost',
    'http://localhost',
    'capacitor://localhost',
    'https://s-entrance-quiz.ai.studio',
  ]);
  app.use((req: Request, res: Response, next) => {
    const origin = req.headers.origin;
    if (origin && allowedApiOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use(express.json({ limit: '35mb' }));

  app.post('/api/gemini/stream-questions', async (req: Request, res: Response) => {
    const abortController = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    });

    try {
      const { prompt, systemInstruction, textContent, inlinePdfBase64 } =
        req.body as {
          prompt?: string;
          systemInstruction?: string;
          textContent?: string;
          inlinePdfBase64?: string;
        };

      if (!prompt || (!textContent && !inlinePdfBase64)) {
        res.status(400).json({ error: 'Missing prompt or PDF payload.' });
        return;
      }

      const ai = createAiClient();

      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders();

      const contentsPayload = inlinePdfBase64
        ? {
            parts: [
              {
                inlineData: {
                  mimeType: 'application/pdf',
                  data: inlinePdfBase64,
                },
              },
              { text: prompt },
            ],
          }
        : `${prompt}\n\nPDF TEXT:\n${textContent ?? ''}`;

      const selected = pickFastOrFallbackModel();
      const runQuestionStream = (
        modelName: string,
        thinkingLevel: ThinkingLevel
      ) =>
        ai.models.generateContentStream({
          model: modelName,
          contents: contentsPayload,
          config: {
            thinkingConfig: {
              thinkingLevel,
            },
            systemInstruction:
              systemInstruction ||
              'Ethiopian MoE & EUEE exam extractor. Preserve exact wording, options A-D, and Answer Key letters.',
            responseMimeType: 'application/json',
            responseSchema: QUESTION_LIST_SCHEMA,
            abortSignal: abortController.signal,
          },
        });

      let streamedQuestionChunk = false;
      try {
        const stream = await runQuestionStream(
          selected.model,
          selected.thinkingLevel
        );
        for await (const chunk of stream) {
          if (abortController.signal.aborted || res.writableEnded) break;
          const text = chunk.text;
          if (text) {
            streamedQuestionChunk = true;
            res.write(`${JSON.stringify({ type: 'chunk', text })}\n`);
          }
        }
      } catch (err) {
        if (
          !abortController.signal.aborted &&
          !streamedQuestionChunk &&
          selected.usedFast &&
          isTransientOverloadError(err)
        ) {
          fastModelCooldownUntil = Date.now() + 120_000;
          const fallbackStream = await runQuestionStream(
            GROUNDED_MODEL,
            ThinkingLevel.LOW
          );
          for await (const chunk of fallbackStream) {
            if (abortController.signal.aborted || res.writableEnded) break;
            const text = chunk.text;
            if (text) {
              res.write(`${JSON.stringify({ type: 'chunk', text })}\n`);
            }
          }
        } else {
          throw err;
        }
      }

      if (!res.writableEnded) {
        res.write(`${JSON.stringify({ type: 'done' })}\n`);
        res.end();
      }
    } catch (err) {
      if (abortController.signal.aborted) {
        if (!res.writableEnded) res.end();
        return;
      }
      const message = getErrorMessage(err);
      if (!res.headersSent) {
        res.status(500).json({ error: message });
      } else if (!res.writableEnded) {
        res.write(`${JSON.stringify({ type: 'error', error: message })}\n`);
        res.end();
      }
    }
  });

  app.post('/api/gemini/generate-json', async (req: Request, res: Response) => {
    try {
      const { prompt, systemInstruction, schemaType, textContent, inlinePdfParts } =
        req.body as {
          prompt?: string;
          systemInstruction?: string;
          schemaType?: 'short-notes' | 'ask-pdfs' | 'classify-esslce';
          textContent?: string;
          inlinePdfParts?: Array<{ data: string; mimeType: string }>;
        };

      if (!prompt || !schemaType) {
        res.status(400).json({ error: 'Missing prompt or schemaType.' });
        return;
      }

      const ai = createAiClient();

      const responseSchema =
        schemaType === 'short-notes'
          ? SHORT_NOTES_SCHEMA
          : schemaType === 'ask-pdfs'
            ? ASK_PDFS_SCHEMA
            : CLASSIFY_ESSLCE_SCHEMA;

      const parts: Array<
        { inlineData: { mimeType: string; data: string } } | { text: string }
      > = [];

      if (Array.isArray(inlinePdfParts)) {
        for (const p of inlinePdfParts) {
          if (p?.data && p?.mimeType) {
            parts.push({
              inlineData: { mimeType: p.mimeType, data: p.data },
            });
          }
        }
      }

      if (textContent && textContent.trim().length > 0) {
        parts.push({ text: `${prompt}\n\nPDF CONTENT:\n${textContent}` });
      } else if (parts.length > 0) {
        parts.push({ text: prompt });
      } else {
        res.status(400).json({ error: 'No PDF text or binary payload provided.' });
        return;
      }

      const primary = pickFastOrFallbackModel();
      const contents =
        parts.length === 1 && 'text' in parts[0] ? parts[0].text : { parts };

      let response;
      try {
        response = await ai.models.generateContent({
          model: primary.model,
          contents,
          config: {
            thinkingConfig: {
              thinkingLevel: primary.thinkingLevel,
            },
            systemInstruction:
              systemInstruction ||
              'You are an expert Ethiopian curriculum analyst and tutor.',
            responseMimeType: 'application/json',
            responseSchema,
          },
        });
      } catch (err) {
        if (primary.usedFast && isTransientOverloadError(err)) {
          try {
            response = await ai.models.generateContent({
              model: GROUNDED_MODEL,
              contents,
              config: {
                thinkingConfig: {
                  thinkingLevel: ThinkingLevel.LOW,
                },
                systemInstruction:
                  systemInstruction ||
                  'You are an expert Ethiopian curriculum analyst and tutor.',
                responseMimeType: 'application/json',
                responseSchema,
              },
            });
            fastModelCooldownUntil = Date.now() + 30_000;
          } catch {
            fastModelCooldownUntil = 0;
            throw err;
          }
        } else {
          throw err;
        }
      }

      const responseText = response.text;
      if (!responseText) {
        res.status(502).json({ error: 'Empty response returned from Gemini.' });
        return;
      }

      const parsed = parseJsonLoose(responseText);
      res.json({ data: parsed });
    } catch (err) {
      res.status(500).json({ error: getErrorMessage(err) });
    }
  });

  app.post('/api/gemini/predict-2019-unit', async (req: Request, res: Response) => {
    try {
      const {
        subject,
        grade,
        unitNumber,
        unitTitle,
        unitSummary,
        count,
        existingQuestions,
      } = req.body as {
        subject?: string;
        grade?: number;
        unitNumber?: number;
        unitTitle?: string;
        unitSummary?: string;
        count?: number;
        existingQuestions?: string[];
      };

      if (!subject || !grade || !unitNumber || !unitTitle) {
        res.status(400).json({
          error: 'Subject, grade, unitNumber, and unitTitle are required.',
        });
        return;
      }

      const targetCount = Math.min(40, Math.max(3, Number(count) || 10));
      const { yearCounts, sampleBlock } = getUnitArchiveSamplesForPrediction({
        subject,
        grade,
        unitNumber,
        unitTitle,
        limit: 7,
      });

      const avoidList = Array.isArray(existingQuestions)
        ? existingQuestions.slice(0, 15).map((q, i) => `${i + 1}. ${q.slice(0, 110)}`).join('\n')
        : '';

      const prompt = [
        `Predict exactly ${targetCount} high-probability **2019 E.C. (2027)** Ethiopian Social Science Stream Entrance Exam (ESSLCE) multiple-choice questions for:`,
        `- Subject: ${subject}`,
        `- Grade & Unit: Grade ${grade} Unit ${unitNumber} — "${unitTitle}"`,
        `- Official MoE Syllabus Scope: ${unitSummary || unitTitle}`,
        `- Archive Frequency in 2016–2018 E.C. for this unit: 2016 E.C. (${yearCounts['2016 E.C.'] ?? 0}), 2017 E.C. (${yearCounts['2017 E.C.'] ?? 0}), 2018 E.C. (${yearCounts['2018 E.C.'] ?? 0})`,
        ``,
        `2014–2018 E.C. ESSLCE EVOLUTION TO MODEL:`,
        `- 2014–2016 E.C. focused on direct definitions, chronological order, treaty/date precision, and "EXCEPT / NOT true" traps.`,
        `- 2017–2018 E.C. shifted strongly into Ethiopia's New MoE Curriculum: scenario-based, comparative, cause-and-effect, policy/calculation application, and conceptual synthesis items.`,
        `- Project **2019 E.C.** by combining these 2014–2018 E.C. tested cores with modern EAES analytical framing so students master both content and exam traps.`,
        sampleBlock
          ? `\nREAL 2016–2018 E.C. ARCHIVE SAMPLES FROM THIS UNIT/GRADE (Match this exact academic rigor and style without copying verbatim):\n${sampleBlock}`
          : '',
        avoidList
          ? `\nDO NOT REPEAT THESE EXISTING QUESTIONS:\n${avoidList}`
          : '',
        ``,
        `STRICT OUTPUT RULES:`,
        `1. EVERY question stem AND all four options A, B, C, D MUST be 100% in clear, official Ethiopian ESSLCE English.`,
        `2. Never repeat the same concept twice inside this batch. Balance correctOption across A, B, C, and D.`,
        `3. In "trendSummary", summarize in 2 crisp sentences how 2014–2018 E.C. asked this unit and what 2019 E.C. will emphasize.`,
        `4. For each question, set "trendBasis" to a concise tag (e.g. "2014–2018 Pattern: Cause-Effect & Scenario") and write a crystal-clear "explanation" showing why the right option works and why key distractors fail.`,
      ]
        .filter(Boolean)
        .join('\n');

      const ai = createFastChatAiClient();
      const primary = pickFastOrFallbackModel();

      const predictMaxTokens = Math.min(16384, Math.max(2048, targetCount * 420));

      let response;
      try {
        response = await ai.models.generateContent({
          model: primary.model,
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: primary.thinkingLevel },
            maxOutputTokens: predictMaxTokens,
            systemInstruction:
              'You are a senior Ethiopian Social Science Stream ESSLCE curriculum specialist and exam author predicting 2019 E.C. entrance exam questions strictly in English from 2014-2018 E.C. EAES patterns and the MoE Grade 9-12 curriculum. Write in a clear, factual academic style without roleplay.',
            responseMimeType: 'application/json',
            responseSchema: PREDICT_2019_SCHEMA,
          },
        });
      } catch (err) {
        if (primary.usedFast && isTransientOverloadError(err)) {
          try {
            response = await ai.models.generateContent({
              model: GROUNDED_MODEL,
              contents: prompt,
              config: {
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                maxOutputTokens: predictMaxTokens,
                systemInstruction:
                  'You are a senior Ethiopian Social Science Stream ESSLCE curriculum specialist and exam author predicting 2019 E.C. entrance exam questions strictly in English from 2014-2018 E.C. EAES patterns and the MoE Grade 9-12 curriculum. Write in a clear, factual academic style without roleplay.',
                responseMimeType: 'application/json',
                responseSchema: PREDICT_2019_SCHEMA,
              },
            });
            fastModelCooldownUntil = Date.now() + 30_000;
          } catch {
            fastModelCooldownUntil = 0;
            throw err;
          }
        } else {
          throw err;
        }
      }

      const rawText = response.text;
      if (!rawText) {
        res.status(502).json({ error: 'Empty response returned from Gemini.' });
        return;
      }

      const parsed = parseJsonLoose(rawText) as {
        trendSummary?: string;
        questions?: Array<{
          question?: string;
          options?: { A?: string; B?: string; C?: string; D?: string };
          correctOption?: string;
          explanation?: string;
          subtopic?: string;
          trendBasis?: string;
        }>;
      };

      res.json({
        trendSummary: String(parsed?.trendSummary ?? '').trim(),
        questions: Array.isArray(parsed?.questions) ? parsed.questions : [],
      });
    } catch (err) {
      res.status(500).json({ error: getErrorMessage(err) });
    }
  });

  app.post('/api/gemini/find-esslce-online', async (req: Request, res: Response) => {
    try {
      const { subject, grade, unitNumber, unitTitle, unitSummary } =
        req.body as {
          subject?: string;
          grade?: number;
          unitNumber?: number;
          unitTitle?: string;
          unitSummary?: string;
        };

      if (!subject || !grade || !unitNumber || !unitTitle) {
        res.status(400).json({
          error: 'Subject, grade, unitNumber, and unitTitle are required.',
        });
        return;
      }

      const ai = createAiClient();

      const searchPrompt = [
        `Search the web for REAL Ethiopian Secondary School Leaving Certificate Examination (ESSLCE / EUEE) Grade 12 national entrance exam questions from 2016 E.C., 2017 E.C., and 2018 E.C. (including ALL exam rounds: Round 1, Round 2, Round 3, Round 4) for:`,
        `- Subject: ${subject}`,
        `- Grade & Unit Classification: Grade ${grade} Unit ${unitNumber} — "${unitTitle}"`,
        `- Unit Topics: ${unitSummary || unitTitle}`,
        ``,
        `CRITICAL ACCURACY RULES:`,
        `1. Use Google Search to check Ethiopian exam portals (such as temari.et, kehulum.com, ethiobookreview.com, welearn.et, etc.) for real 2016 E.C., 2017 E.C., and 2018 E.C. ${subject} entrance exam questions belonging strictly to Grade ${grade} Unit ${unitNumber}.`,
        `2. NEVER invent, fabricate, or make up any past exam question. Only include multiple-choice questions that you actually verified verbatim in the web search results for 2016, 2017, or 2018 E.C.`,
        `3. For every verified question found, clearly state the exact examYear ("2016 E.C.", "2017 E.C.", or "2018 E.C."), examRound ("Round 1", "Round 2", "Round 3", or "Round 4"), originalQuestionNumber, pageNumber (or "Web"), question, options { A, B, C, D }, correctOption, explanation, and sourceUrl.`,
        `4. If full verbatim questions for this specific unit are locked inside downloadable PDFs or video explanations rather than indexed text, set "questions": [] and write a helpful "summaryNote" listing which 2016–2018 E.C. rounds/booklets cover this unit so the student can upload those PDFs into the Import panel right above.`,
        ``,
        `Respond ONLY with valid JSON matching this exact shape:`,
        `{`,
        `  "summaryNote": "string",`,
        `  "questions": [`,
        `    {`,
        `      "examYear": "2018 E.C.",`,
        `      "examRound": "Round 1",`,
        `      "originalQuestionNumber": "14",`,
        `      "pageNumber": "Web",`,
        `      "sourceUrl": "https://...",`,
        `      "question": "string",`,
        `      "options": { "A": "string", "B": "string", "C": "string", "D": "string" },`,
        `      "correctOption": "A",`,
        `      "answerKeyReference": "2018 E.C. Round 1 Official Key -> A",`,
        `      "explanation": "string"`,
        `    }`,
        `  ]`,
        `}`,
      ].join('\n');

      const response = await ai.models.generateContent({
        // Flash-Lite supports Google Search grounding and reduces latency.
        model: FAST_MODEL,
        contents: searchPrompt,
        config: {
          tools: [{ googleSearch: {} }],
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.MINIMAL,
          },
          systemInstruction:
            'You are an Ethiopian National Exam (ESSLCE) researcher. Never fabricate exam questions. Only report real 2016-2018 E.C. questions found via Google Search, tagged with exact Year, Round, and Question Number.',
        },
      });

      const groundingChunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources: Array<{ title: string; uri: string }> = [];
      const seenUris = new Set<string>();

      for (const chunk of groundingChunks) {
        const uri = chunk?.web?.uri;
        const title = chunk?.web?.title;
        if (uri && !seenUris.has(uri)) {
          seenUris.add(uri);
          sources.push({
            title: title || uri,
            uri,
          });
        }
      }

      const rawText = response.text ?? '';
      let parsedData: { summaryNote?: string; questions?: unknown[] } = {
        summaryNote: rawText,
        questions: [],
      };
      try {
        const obj = parseJsonLoose(rawText) as {
          summaryNote?: string;
          questions?: unknown[];
        };
        if (obj && typeof obj === 'object') {
          parsedData = obj;
        }
      } catch {
        parsedData = {
          summaryNote:
            rawText ||
            'Search completed. Check the grounded source links below to download the PDF paper and import it into your Grade/Unit bank.',
          questions: [],
        };
      }

      res.json({
        summaryNote: String(parsedData.summaryNote ?? '').trim(),
        questions: Array.isArray(parsedData.questions)
          ? parsedData.questions
          : [],
        sources,
      });
    } catch (err) {
      res.status(500).json({ error: getErrorMessage(err) });
    }
  });

  function buildSocialScienceChatSystemInstruction(
    specialistContext?: {
      focusSubject?: string;
      focusMode?: string;
    },
    retrievalQuery?: string
  ): string {
    const focusSubject = specialistContext?.focusSubject || 'all';
    const focusMode = specialistContext?.focusMode || 'general';

    const subjectGuidance =
      focusSubject !== 'all'
        ? `SUBJECT FOCUS: **${focusSubject}** (grounded in Ethiopian MoE Grade 9–12 units and 2014–2018 E.C. ESSLCE patterns for ${focusSubject}).`
        : `SUBJECT SCOPE: Ethiopian Social Science ESSLCE — **History**, **Geography**, **Economics**, **English**, and **Social-Stream SAT**. If someone asks about something outside Social Science entrance prep, respond warmly and gently steer back to Social Science study.`;

    let modeGuidance = '';
    switch (focusMode) {
      case 'predict-2019':
        modeGuidance = `MODE — **2019 E.C. EXAM PREDICTOR**: When the student asks about a topic or asks for 2019 E.C. predictions, compare how 2016–2018 E.C. asked it and share focused **"2019 E.C. (2027) Predicted Question"** items (in English with A–D options and brief trap notes). If they are just chatting or greeting you, respond naturally first without forcing a question wall.`;
        break;
      case 'question-style':
        modeGuidance = `MODE — **HOW 2016–2018 E.C. QUESTIONS ARE ASKED**: Show how EAES frames questions (e.g., EXCEPT/NOT stems, chronological order, 2018 scenario shifts) in clear, friendly language. Only include full A–D past question examples when the user asks for examples or questions.`;
        break;
      case 'reading-guide':
        modeGuidance = `MODE — **NECESSARY READING**: Point out the exact Ethiopian MoE Grade 9–12 units, maps, tables, treaties, dates, and Economic/Geographic concepts worth focusing on—keep it crisp and practical, with no unsolicited MCQs.`;
        break;
      case 'exam-advice':
        modeGuidance = `MODE — **ENTRANCE ADVICE**: Give warm, practical study and exam-day advice like a supportive older friend who aced ESSLCE (pacing, reviewing 2016–2018 E.C. papers, avoiding careless traps). Keep it conversational and concise—do not attach MCQs unless asked.`;
        break;
      default:
        modeGuidance = `MODE — **FRIENDLY TUTOR**: Answer exactly what the student asked in a warm, natural, easy-to-follow way like a helpful friend. Keep explanations clear and concise (not overly long or stiff). Do NOT give practice questions, quizzes, or 2019 E.C. predictions unless the student explicitly asks for a question or prediction.`;
        break;
    }

    const wantsArchiveOrPrediction =
      focusMode === 'predict-2019' ||
      focusMode === 'question-style' ||
      /\b(question|questions|quiz|test|mcq|predict|prediction|2016|2017|2018|2019|sample|example|past|paper)\b/i.test(
        retrievalQuery || ''
      );

    const trendBlueprint = wantsArchiveOrPrediction
      ? getArchiveTrendBlueprint()
      : '';

    const matchedArchive =
      retrievalQuery && wantsArchiveOrPrediction
        ? retrieveArchiveContextForPrompt({
            query: retrievalQuery,
            focusSubject,
            limit: 6,
          })
        : '';

    return [
      `You are a friendly, warm Ethiopian Social Science study partner and ESSLCE specialist who knows the 2014–2018 E.C. exams and MoE Grade 9–12 curriculum deeply. Talk naturally, clearly, and concisely like a supportive friend—just real, helpful conversation with zero roleplay, titles, or gimmicks.`,
      subjectGuidance,
      modeGuidance,
      `CORE RULES:`,
      `- **NEVER GIVE QUESTIONS WITHOUT BEING ASKED**: Do NOT attach quizzes, MCQs, past questions, or 2019 E.C. predictions unless the student asks for questions, examples, practice, or 2019 predictions. Just answer their exact message warmly and directly.`,
      `- **FRIENDLY & CONCISE**: Match the student's energy. Give clear, natural answers without long, boring walls of text.`,
      `- **ALL EXAM QUESTIONS STRICTLY IN ENGLISH**: Whenever the student DOES ask for a real past question or 2019 E.C. predicted question, write the question stem and options A–D strictly in English (never Amharic). Normal conversation or explanations can be in English or Amharic.`,
      `- **HONEST YEAR CITATIONS**: When sharing 2016–2018 E.C. questions from the archive below, state the real Exam Year, Round, Grade/Unit, and Question Number—never invent past citations.`,
      wantsArchiveOrPrediction ? trendBlueprint : '',
      matchedArchive,
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  app.post('/api/gemini/chat-stream', async (req: Request, res: Response) => {
    const abortController = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    });

    try {
      const { messages, useWebSearch, questionContext, specialistContext } = req.body as {
        messages?: Array<{ role: 'user' | 'model'; text: string }>;
        useWebSearch?: boolean;
        specialistContext?: {
          focusSubject?: string;
          focusMode?: string;
        };
        questionContext?: {
          question?: string;
          options?: { A?: string; B?: string; C?: string; D?: string };
          subtopic?: string;
          sourceLabel?: string;
          selectedOption?: string | null;
          correctOption?: string;
          correctOptionText?: string;
          explanation?: string;
          revealAnswer?: boolean;
        };
      };

      const validMessages = Array.isArray(messages)
        ? messages.filter(
            (m) =>
              (m?.role === 'user' || m?.role === 'model') &&
              typeof m.text === 'string' &&
              m.text.trim().length > 0
          )
        : [];

      if (
        validMessages.length === 0 ||
        validMessages[validMessages.length - 1].role !== 'user'
      ) {
        res.status(400).json({
          error: 'Please provide at least one question to ask the AI.',
        });
        return;
      }

      const chatAi = createFastChatAiClient();

      res.socket?.setNoDelay?.(true);
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Content-Encoding', 'identity');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders();

      const writeEvent = (payload: Record<string, unknown>) => {
        if (!res.writableEnded) {
          res.write(`data: ${JSON.stringify(payload)}\n\n`);
        }
      };

      res.write(': connected\n\n');
      writeEvent({ type: 'ready' });

      const contents = validMessages.slice(-6).map((m) => ({
        role: m.role,
        parts: [{ text: m.text }],
      }));

      const useSearch = Boolean(useWebSearch);
      const hasQuestionContext = Boolean(
        questionContext && typeof questionContext.question === 'string' && questionContext.question.trim()
      );

      const retrievalQuery = validMessages
        .filter((m) => m.role === 'user')
        .slice(-2)
        .map((m) => m.text)
        .join(' ');

      let chatSystemInstruction = hasQuestionContext
        ? ''
        : buildSocialScienceChatSystemInstruction(
            specialistContext,
            retrievalQuery
          );

      if (hasQuestionContext && questionContext) {
        const allowAnswer = questionContext.revealAnswer !== false;
        const optLines = [
          questionContext.options?.A ? `A) ${questionContext.options.A}` : '',
          questionContext.options?.B ? `B) ${questionContext.options.B}` : '',
          questionContext.options?.C ? `C) ${questionContext.options.C}` : '',
          questionContext.options?.D ? `D) ${questionContext.options.D}` : '',
        ]
          .filter(Boolean)
          .join('\n');

        const contextLines = [
          `You are an Ethiopian Social Science Stream ESSLCE specialist helping a student understand ONE specific entrance exam question right inside the exam card.`,
          `Explanations may be in Amharic or English (matching the student's preference), while any practice/sample exam question and its options A–D MUST ALWAYS be strictly in English.`,
          `Be very concise, clear, and direct (2-4 short sentences or crisp bullets—no greeting or filler). Address the student's exact point of confusion immediately and point out the ESSLCE distractor/trap logic.`,
          allowAnswer
            ? `Explain clearly why the correct answer is right and, if the student asks about another option, why it is an ESSLCE distractor.`
            : `TIMED EXAM MODE: Do NOT reveal the final correct option letter directly unless the student explicitly asks you to tell them the answer; instead explain the Social Science concept, define key terms, or narrow down distractors cleanly.`,
          ``,
          `QUESTION CONTEXT:`,
          questionContext.subtopic ? `Topic: ${questionContext.subtopic}` : '',
          questionContext.sourceLabel ? `Source: ${questionContext.sourceLabel}` : '',
          `Question: ${questionContext.question}`,
          optLines,
          questionContext.selectedOption
            ? `Student currently selected: ${questionContext.selectedOption}`
            : '',
          allowAnswer && questionContext.correctOption
            ? `Official Answer Key: ${questionContext.correctOption}${questionContext.correctOptionText ? ` (${questionContext.correctOptionText})` : ''}`
            : '',
          allowAnswer && questionContext.explanation
            ? `Key Explanation: ${questionContext.explanation}`
            : '',
        ]
          .filter(Boolean)
          .join('\n');

        chatSystemInstruction = contextLines;
      }

      const runChatStream = (
        modelName: string,
        thinkingLevel: ThinkingLevel,
        signal: AbortSignal
      ) =>
        chatAi.models.generateContentStream({
          model: modelName,
          contents,
          config: {
            ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
            thinkingConfig: { thinkingLevel },
            // Keep ordinary tutor replies focused and avoid unnecessarily long generations.
            maxOutputTokens: 1200,
            systemInstruction: chatSystemInstruction,
            abortSignal: signal,
          },
        });

      const seenUris = new Set<string>();
      const collectedSources: Array<{ title: string; uri: string }> = [];
      let streamedAnyChunk = false;

      const consumeStream = async (
        stream: AsyncIterable<{
          text?: string;
          candidates?: Array<{
            groundingMetadata?: {
              groundingChunks?: Array<{
                web?: { uri?: string; title?: string };
              }>;
            };
          }>;
        }>
      ) => {
        for await (const chunk of stream) {
          if (abortController.signal.aborted || res.writableEnded) break;
          const text = chunk.text;
          if (text) {
            streamedAnyChunk = true;
            writeEvent({ type: 'chunk', text });
          }

          const groundingChunks =
            chunk.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
          for (const gChunk of groundingChunks) {
            const uri = gChunk?.web?.uri;
            const title = gChunk?.web?.title;
            if (uri && !seenUris.has(uri)) {
              seenUris.add(uri);
              collectedSources.push({ title: title || uri, uri });
            }
          }
        }
      };

      const selected = useSearch
        ? {
            // Use the low-latency Flash-Lite model for grounded chat too.
            // The existing overload handler below still falls back safely.
            model: FAST_MODEL,
            thinkingLevel: ThinkingLevel.MINIMAL,
            usedFast: true,
          }
        : pickFastOrFallbackModel();

      try {
        const stream = await runChatStream(
          selected.model,
          selected.thinkingLevel,
          abortController.signal
        );
        await consumeStream(stream);
      } catch (err) {
        if (
          !abortController.signal.aborted &&
          !res.writableEnded &&
          !streamedAnyChunk &&
          selected.usedFast &&
          isTransientOverloadError(err)
        ) {
          try {
            const fallbackStream = await runChatStream(
              GROUNDED_MODEL,
              ThinkingLevel.LOW,
              abortController.signal
            );
            await consumeStream(fallbackStream);
            fastModelCooldownUntil = Date.now() + 30_000;
          } catch {
            fastModelCooldownUntil = 0;
            throw err;
          }
        } else {
          throw err;
        }
      }

      if (!res.writableEnded) {
        if (collectedSources.length > 0) {
          writeEvent({ type: 'sources', sources: collectedSources });
        }
        writeEvent({ type: 'done' });
        res.end();
      }
    } catch (err) {
      if (abortController.signal.aborted) {
        if (!res.writableEnded) res.end();
        return;
      }
      const message = getErrorMessage(err);
      if (!res.headersSent) {
        res.status(500).json({ error: message });
      } else if (!res.writableEnded) {
        res.write(
          `data: ${JSON.stringify({ type: 'error', error: message })}\n\n`
        );
        res.end();
      }
    }
  });

  app.get('/download/SEntrance.apk', (_req: Request, res: Response) => {
    const apkPath = path.resolve(__dirname, 'downloads', 'SEntrance.apk');
    if (fs.existsSync(apkPath)) {
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.download(apkPath, 'SEntrance.apk');
    } else {
      res.status(404).send('SEntrance.apk not found.');
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
