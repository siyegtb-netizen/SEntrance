import { apiUrl } from './apiUrl';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  ESSLCE_GRADES,
  ETHIOPIAN_CURRICULUM,
  buildCurriculumCatalogPrompt,
} from '../data/ethiopianCurriculum';
import type {
  BankedExamQuestion,
  CustomQuestionResult,
  EsslceGrade,
  EsslceRound,
  EsslceSubject,
  EsslceYear,
  OnlineExamSearchResult,
  OptionKey,
  PredictedExamQuestion,
  QuizQuestion,
  ShortNotesResult,
} from '../types/quiz';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

const MAX_INLINE_PDF_BYTES = 20 * 1024 * 1024;
const MIN_TEXT_CHARS_FOR_LOCAL_EXTRACT = 80;
const PDF_PAGE_BATCH_SIZE = 16;
const SINGLE_CALL_CHAR_LIMIT = 42_000;
const MAX_PARALLEL_CHUNKS = 6;
const MAX_COMBINED_NOTES_CHARS = 180_000;

interface PdfPageData {
  fileName: string;
  pageNumber: number;
  text: string;
  isAnswerKey: boolean;
}

const extractedPagesCache = new Map<string, PdfPageData[]>();
const inFlightExtractions = new Map<string, Promise<PdfPageData[]>>();
const base64PdfCache = new Map<string, string>();

function getPdfCacheKey(file: File): string {
  return `${file.name}::${file.size}::${file.lastModified}`;
}

function detectAnswerKeyPage(text: string): boolean {
  if (
    /\b(answer\s*key|answers?\s*(?:&|and)?\s*explanations?|key\s+to\s+questions|correct\s+answers?)\b/i.test(
      text
    )
  ) {
    return true;
  }
  const keyPairMatches = text.match(/(?:^|\s)\d{1,3}\s*[.):\-]?\s*[ABCD]\b/g);
  return (keyPairMatches?.length ?? 0) >= 10;
}

async function extractSinglePage(
  pdf: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  fileName: string
): Promise<PdfPageData> {
  const page = await pdf.getPage(pageNumber);
  const content = await page.getTextContent();

  let pageText = '';
  let lastY: number | null = null;

  for (const item of content.items) {
    if (!('str' in item)) continue;
    const str = item.str;
    const y = Array.isArray(item.transform) ? Number(item.transform[5]) : null;

    if (lastY !== null && y !== null && Math.abs(y - lastY) > 3) {
      pageText += '\n';
    } else if (
      pageText.length > 0 &&
      !pageText.endsWith('\n') &&
      !pageText.endsWith(' ') &&
      str.length > 0 &&
      !str.startsWith(' ')
    ) {
      pageText += ' ';
    }

    pageText += str;

    if ('hasEOL' in item && item.hasEOL) {
      pageText += '\n';
    }

    if (y !== null) {
      lastY = y;
    }
  }

  const cleaned = pageText
    .replace(/\u0000/g, 'fi')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return {
    fileName,
    pageNumber,
    text: cleaned,
    isAnswerKey: detectAnswerKeyPage(cleaned),
  };
}

function stripRepeatedBoilerplate(pages: PdfPageData[]): PdfPageData[] {
  if (pages.length < 5) return pages;

  const lineCounts = new Map<string, number>();
  for (const p of pages) {
    const uniqueLines = new Set(
      p.text
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.length > 4 && l.length < 100)
    );
    for (const line of uniqueLines) {
      lineCounts.set(line, (lineCounts.get(line) ?? 0) + 1);
    }
  }

  const threshold = Math.max(4, Math.floor(pages.length * 0.45));
  const boilerplate = new Set<string>();
  for (const [line, count] of lineCounts.entries()) {
    if (
      count >= threshold &&
      !/\b(unit|grade|chapter|section|answer|key|round|20\d\d|19\d\d)\b/i.test(
        line
      )
    ) {
      boilerplate.add(line);
    }
  }

  if (boilerplate.size === 0) return pages;

  return pages.map((p) => ({
    ...p,
    text: p.text
      .split('\n')
      .filter((l) => !boilerplate.has(l.trim()))
      .join('\n')
      .trim(),
  }));
}

async function extractPagesFromPdfCached(file: File): Promise<PdfPageData[]> {
  const cacheKey = getPdfCacheKey(file);
  const cached = extractedPagesCache.get(cacheKey);
  if (cached !== undefined) {
    return cached;
  }

  const inFlight = inFlightExtractions.get(cacheKey);
  if (inFlight) {
    return inFlight;
  }

  const promise = (async () => {
    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({
      data: arrayBuffer,
      disableFontFace: true,
      verbosity: 0,
    });
    const pdf = await loadingTask.promise;

    const rawPages: PdfPageData[] = new Array(pdf.numPages);

    for (
      let start = 1;
      start <= pdf.numPages;
      start += PDF_PAGE_BATCH_SIZE
    ) {
      const end = Math.min(start + PDF_PAGE_BATCH_SIZE - 1, pdf.numPages);
      const batchNumbers: number[] = [];
      for (let p = start; p <= end; p++) {
        batchNumbers.push(p);
      }
      const batch = await Promise.all(
        batchNumbers.map((pageNum) =>
          extractSinglePage(pdf, pageNum, file.name)
        )
      );
      batchNumbers.forEach((pageNum, idx) => {
        rawPages[pageNum - 1] = batch[idx];
      });
    }

    const cleanedPages = stripRepeatedBoilerplate(rawPages);
    extractedPagesCache.set(cacheKey, cleanedPages);
    return cleanedPages;
  })();

  inFlightExtractions.set(cacheKey, promise);

  try {
    return await promise;
  } finally {
    inFlightExtractions.delete(cacheKey);
  }
}

export function preloadPdfText(file: File): void {
  void extractPagesFromPdfCached(file).catch(() => {
    // Background warm-up; errors handled during active operation
  });
}

function readFileAsBase64Cached(file: File): Promise<string> {
  const cacheKey = getPdfCacheKey(file);
  const existing = base64PdfCache.get(cacheKey);
  if (existing) {
    return Promise.resolve(existing);
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Could not read the PDF file data.'));
        return;
      }
      const commaIndex = result.indexOf(',');
      const base64 = commaIndex >= 0 ? result.slice(commaIndex + 1) : result;
      base64PdfCache.set(cacheKey, base64);
      resolve(base64);
    };
    reader.onerror = () => {
      reject(new Error('Failed to read the selected PDF file.'));
    };
    reader.readAsDataURL(file);
  });
}

async function gatherAllPdfPages(files: File[]): Promise<{
  pages: PdfPageData[];
  totalChars: number;
  scannedFiles: File[];
}> {
  const pageArrays = await Promise.all(
    files.map((f) =>
      extractPagesFromPdfCached(f).catch(() => [] as PdfPageData[])
    )
  );

  const pages: PdfPageData[] = [];
  const scannedFiles: File[] = [];

  files.forEach((file, idx) => {
    const filePages = pageArrays[idx] ?? [];
    const chars = filePages.reduce(
      (sum, p) => sum + p.text.replace(/\s+/g, '').length,
      0
    );
    if (chars >= MIN_TEXT_CHARS_FOR_LOCAL_EXTRACT) {
      pages.push(...filePages);
    } else {
      scannedFiles.push(file);
    }
  });

  const totalChars = pages.reduce(
    (sum, p) => sum + p.text.replace(/\s+/g, '').length,
    0
  );

  return { pages, totalChars, scannedFiles };
}

function stripOptionPrefix(text: string, key: OptionKey): string {
  const trimmed = text.trim();
  const prefixRegex = new RegExp(`^\\(?${key}\\)?[.):\\-]\\s+`, 'i');
  return trimmed.replace(prefixRegex, '').trim();
}

function parseOptionLetter(value: string, answerKeyRef: string): OptionKey {
  const trimmed = value.trim();
  const exactMatch = trimmed.match(
    /^(?:option\s+|answer(?:\s+is)?[:\s]+|key[:\s]+)?\(?([ABCD])\)?(?:[.):\-\s]|$)/i
  );
  if (exactMatch?.[1]) {
    return exactMatch[1].toUpperCase() as OptionKey;
  }

  const refMatch = answerKeyRef.match(
    /(?:->|:|=|\banswer\b|\bkey\b)\s*\(?([ABCD])\)?\s*$/i
  );
  if (refMatch?.[1]) {
    return refMatch[1].toUpperCase() as OptionKey;
  }

  return 'A';
}

function inferExamYear(rawYear: string, fileName?: string): string | undefined {
  const cleaned = rawYear.trim();
  if (
    cleaned &&
    cleaned.toLowerCase() !== 'unknown' &&
    cleaned.toLowerCase() !== 'none'
  ) {
    return cleaned;
  }
  if (fileName) {
    const match = fileName.match(/\b(19\d{2}|20\d{2})\b/);
    if (match?.[1]) {
      return match[1];
    }
  }
  return undefined;
}

function inferExamRound(
  rawRound: string,
  fileName?: string
): string | undefined {
  const cleaned = rawRound.trim();
  if (
    cleaned &&
    cleaned.toLowerCase() !== 'unknown' &&
    cleaned.toLowerCase() !== 'none'
  ) {
    return cleaned;
  }
  if (fileName) {
    const match = fileName.match(
      /\b(?:round|r)[\s_-]*([1-4])\b|\b([1-4])(?:st|nd|rd|th)?[\s_-]*round\b/i
    );
    const digit = match?.[1] || match?.[2];
    if (digit) {
      return `Round ${digit}`;
    }
  }
  return undefined;
}

function normalizeExtractedQuestion(
  rawItem: unknown,
  id: number,
  fallbackTopic: string,
  includeFileName: boolean,
  defaultFileName?: string
): QuizQuestion | null {
  if (!rawItem || typeof rawItem !== 'object') return null;
  const item = rawItem as Record<string, unknown>;
  const rawOptions = (item.options ?? {}) as Record<string, unknown>;
  const rawSource = (item.source ?? {}) as Record<string, unknown>;

  const options: Record<OptionKey, string> = {
    A: stripOptionPrefix(String(rawOptions.A ?? ''), 'A'),
    B: stripOptionPrefix(String(rawOptions.B ?? ''), 'B'),
    C: stripOptionPrefix(String(rawOptions.C ?? ''), 'C'),
    D: stripOptionPrefix(String(rawOptions.D ?? ''), 'D'),
  };

  const questionText = String(item.question ?? '').trim();
  if (!questionText || !options.A || !options.B || !options.C || !options.D) {
    return null;
  }

  const rawAnswerKeyRef = String(item.answerKeyReference ?? '').trim();
  const correctOption = parseOptionLetter(
    String(item.correctOption ?? ''),
    rawAnswerKeyRef
  );

  const rawFileName = String(rawSource.fileName ?? '').trim();
  const resolvedFileName = includeFileName
    ? rawFileName || defaultFileName
    : undefined;
  const resolvedExamYear = inferExamYear(
    String(rawSource.examYear ?? item.examYear ?? ''),
    rawFileName || defaultFileName
  );
  const resolvedExamRound = inferExamRound(
    String(rawSource.examRound ?? item.examRound ?? ''),
    rawFileName || defaultFileName
  );
  const rawSourceUrl = String(
    rawSource.sourceUrl ?? item.sourceUrl ?? ''
  ).trim();

  return {
    id,
    question: questionText,
    options,
    correctOption,
    correctOptionText: options[correctOption],
    answerKeyReference: rawAnswerKeyRef || undefined,
    explanation: String(item.explanation ?? '').trim(),
    subtopic: item.subtopic ? String(item.subtopic).trim() : undefined,
    source: {
      fileName: resolvedFileName,
      examYear: resolvedExamYear,
      examRound: resolvedExamRound,
      sourceUrl: rawSourceUrl || undefined,
      pageNumber:
        String(rawSource.pageNumber ?? item.pageNumber ?? '').trim() ||
        'Unknown',
      originalQuestionNumber:
        String(
          rawSource.originalQuestionNumber ??
            item.originalQuestionNumber ??
            ''
        ).trim() || `${id}`,
      sectionHeader:
        String(rawSource.sectionHeader ?? '').trim() || fallbackTopic,
    },
  };
}

function extractCompletedArrayObjects(
  buffer: string,
  startScanPos: number
): { objects: unknown[]; nextScanPos: number } {
  const objects: unknown[] = [];
  let inString = false;
  let escaped = false;
  let depth = 0;
  let objectStart = -1;
  let pos = startScanPos;

  for (let i = startScanPos; i < buffer.length; i++) {
    const ch = buffer[i];

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      continue;
    }

    if (ch === '{') {
      if (depth === 0) {
        objectStart = i;
      }
      depth++;
    } else if (ch === '}') {
      if (depth > 0) {
        depth--;
        if (depth === 0 && objectStart !== -1) {
          const slice = buffer.slice(objectStart, i + 1);
          try {
            objects.push(JSON.parse(slice));
          } catch {
            // Handled by final fallback parse if needed
          }
          objectStart = -1;
          pos = i + 1;
        }
      }
    }
  }

  return { objects, nextScanPos: pos };
}

function formatPages(pages: PdfPageData[]): string {
  return pages
    .map(
      (p) =>
        `=== DOC: ${p.fileName} | PDF PAGE ${p.pageNumber} ===\n${p.text}`
    )
    .join('\n\n');
}

interface PayloadChunk {
  fileName: string;
  text: string;
}

function buildPayloadChunksForSingleFile(
  fileName: string,
  filePages: PdfPageData[]
): PayloadChunk[] {
  const fullText = formatPages(filePages);
  if (fullText.length <= SINGLE_CALL_CHAR_LIMIT) {
    return [{ fileName, text: fullText }];
  }

  const keyPages = filePages.filter((p) => p.isAnswerKey);
  const fallbackKeyPages =
    keyPages.length > 0
      ? keyPages
      : filePages.slice(Math.max(0, filePages.length - 3));
  const keySet = new Set(fallbackKeyPages.map((p) => p.pageNumber));
  const answerKeyBlock = formatPages(fallbackKeyPages);
  const questionPages = filePages.filter((p) => !keySet.has(p.pageNumber));

  if (questionPages.length === 0) {
    return [{ fileName, text: fullText }];
  }

  const chunkCount = Math.min(
    MAX_PARALLEL_CHUNKS,
    Math.max(2, Math.ceil(fullText.length / SINGLE_CALL_CHAR_LIMIT))
  );
  const pagesPerChunk = Math.ceil(questionPages.length / chunkCount);
  const chunks: PayloadChunk[] = [];

  for (let i = 0; i < questionPages.length; i += pagesPerChunk) {
    const slice = questionPages.slice(i, i + pagesPerChunk);
    chunks.push({
      fileName,
      text: `${formatPages(slice)}\n\n=== OFFICIAL ANSWER KEY PAGES (${fileName}) ===\n${answerKeyBlock}`,
    });
  }

  return chunks;
}

function buildPayloadChunks(pages: PdfPageData[]): PayloadChunk[] {
  const byFile = new Map<string, PdfPageData[]>();
  for (const p of pages) {
    const list = byFile.get(p.fileName) ?? [];
    list.push(p);
    byFile.set(p.fileName, list);
  }

  const chunks: PayloadChunk[] = [];
  for (const [fileName, filePages] of byFile.entries()) {
    chunks.push(...buildPayloadChunksForSingleFile(fileName, filePages));
  }
  return chunks;
}

function buildBalancedCombinedText(
  pages: PdfPageData[],
  maxTotalChars: number
): string {
  const full = formatPages(pages);
  if (full.length <= maxTotalChars) {
    return full;
  }

  const byFile = new Map<string, PdfPageData[]>();
  for (const p of pages) {
    const list = byFile.get(p.fileName) ?? [];
    list.push(p);
    byFile.set(p.fileName, list);
  }

  const fileEntries = Array.from(byFile.entries());
  const fileTexts = fileEntries.map(([name, filePages]) => ({
    name,
    pages: filePages,
    fullLength: formatPages(filePages).length,
  }));

  let remainingBudget = maxTotalChars;
  let remainingCount = fileTexts.length;
  const sortedBySize = [...fileTexts].sort(
    (a, b) => a.fullLength - b.fullLength
  );
  const budgets = new Map<string, number>();

  for (const entry of sortedBySize) {
    const equalShare = Math.floor(
      remainingBudget / Math.max(1, remainingCount)
    );
    const allocated = Math.min(entry.fullLength, equalShare);
    budgets.set(entry.name, allocated);
    remainingBudget -= allocated;
    remainingCount--;
  }

  const sections: string[] = [];
  for (const [fileName, filePages] of fileEntries) {
    const budget = budgets.get(fileName) ?? 15_000;
    const rawFileText = formatPages(filePages);
    if (rawFileText.length <= budget) {
      sections.push(rawFileText);
      continue;
    }

    const sampled: PdfPageData[] = [];
    let used = 0;
    const step = Math.max(1, Math.floor(rawFileText.length / budget));
    const visited = new Set<number>();

    for (let i = 0; i < filePages.length; i += step) {
      const p = filePages[i];
      const block = `=== DOC: ${p.fileName} | PDF PAGE ${p.pageNumber} ===\n${p.text}\n\n`;
      if (used + block.length <= budget || sampled.length === 0) {
        sampled.push(p);
        visited.add(p.pageNumber);
        used += block.length;
      }
    }

    if (used < budget) {
      for (const p of filePages) {
        if (visited.has(p.pageNumber)) continue;
        const block = `=== DOC: ${p.fileName} | PDF PAGE ${p.pageNumber} ===\n${p.text}\n\n`;
        if (used + block.length <= budget) {
          sampled.push(p);
          visited.add(p.pageNumber);
          used += block.length;
        }
      }
      sampled.sort((a, b) => a.pageNumber - b.pageNumber);
    }

    sections.push(formatPages(sampled).slice(0, budget));
  }

  return sections.join('\n\n');
}

async function readErrorFromResponse(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    if (data?.error) return data.error;
  } catch {
    // Ignore JSON error parse failure
  }
  return `Server request failed (${res.status})`;
}

async function streamQuestionsFromServer(params: {
  prompt: string;
  systemInstruction: string;
  textContent?: string;
  inlinePdfBase64?: string;
  signal?: AbortSignal;
  onChunkText: (text: string) => void;
}): Promise<void> {
  const response = await fetch(apiUrl('/api/gemini/stream-questions'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: params.signal,
    body: JSON.stringify({
      prompt: params.prompt,
      systemInstruction: params.systemInstruction,
      textContent: params.textContent,
      inlinePdfBase64: params.inlinePdfBase64,
    }),
  });

  if (!response.ok) {
    throw new Error(await readErrorFromResponse(response));
  }

  if (!response.body) {
    throw new Error('Streaming response body was unavailable.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let lineBuffer = '';

  const processLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    const event = JSON.parse(trimmed) as {
      type: 'chunk' | 'done' | 'error';
      text?: string;
      error?: string;
    };
    if (event.type === 'error') {
      throw new Error(event.error || 'Streaming failed.');
    }
    if (event.type === 'chunk' && event.text) {
      params.onChunkText(event.text);
    }
  };

  while (true) {
    if (params.signal?.aborted) {
      void reader.cancel().catch(() => {});
      break;
    }
    const { done, value } = await reader.read();
    if (done) break;
    lineBuffer += decoder.decode(value, { stream: true });

    let newlineIndex = lineBuffer.indexOf('\n');
    while (newlineIndex >= 0) {
      const line = lineBuffer.slice(0, newlineIndex);
      lineBuffer = lineBuffer.slice(newlineIndex + 1);
      processLine(line);
      newlineIndex = lineBuffer.indexOf('\n');
    }
  }

  if (lineBuffer.trim() && !params.signal?.aborted) {
    processLine(lineBuffer);
  }
}

async function generateJsonFromServer<T>(params: {
  prompt: string;
  systemInstruction: string;
  schemaType: 'short-notes' | 'ask-pdfs' | 'classify-esslce';
  textContent?: string;
  inlinePdfParts?: Array<{ data: string; mimeType: string }>;
}): Promise<T> {
  const response = await fetch(apiUrl('/api/gemini/generate-json'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    throw new Error(await readErrorFromResponse(response));
  }

  const payload = (await response.json()) as { data?: T; error?: string };
  if (payload.error) {
    throw new Error(payload.error);
  }
  if (payload.data === undefined) {
    throw new Error('Server returned empty JSON payload.');
  }
  return payload.data;
}

export interface GenerateQuizParams {
  files: File[];
  topic: string;
  questionCount: number;
  onQuestion?: (question: QuizQuestion) => void;
}

export async function generateQuizFromPdf({
  files,
  topic,
  questionCount,
  onQuestion,
}: GenerateQuizParams): Promise<QuizQuestion[]> {
  if (files.length === 0) {
    throw new Error('Please upload at least one PDF file.');
  }

  const rawTopic = topic.trim();
  const hasSpecificTopic = rawTopic.length > 0;
  const requestedTopic = rawTopic || 'All Exam Topics';
  const multipleFiles = files.length > 1;
  const defaultFileName = files[0]?.name;

  const systemInstruction =
    'Ethiopian MoE & EUEE exam extractor. Strictly follow requested Grade & Unit syllabus or topic across uploaded PDFs (never mix Grades 9-12 when a Grade is specified). Always identify the exact source PDF filename, exam year, and exam round, copy questions verbatim in original A-D order, and match exact Answer Key letters.';

  const buildPrompt = (
    exactCount: number,
    skipList: string[] = [],
    targetFileName?: string
  ) => {
    const scopeLine = hasSpecificTopic
      ? `Ethiopian Secondary School Curriculum (MoE / EUEE) Topic / Query: "${requestedTopic}"`
      : `Task: Extract representative multiple-choice exam questions across the uploaded PDF.`;
    const filterRule = hasSpecificTopic
      ? `1. If "${requestedTopic}" specifies a Grade or Unit (e.g., Grade 12 Unit 1), filter STRICTLY by that Ethiopian MoE Grade & Unit syllabus and EXCLUDE other Grades/Units. If "${requestedTopic}" is a subject/concept (e.g., "Climate"), extract every matching question about "${requestedTopic}".`
      : `1. Extract verified multiple-choice questions present in this PDF.`;

    const lines = [
      scopeLine,
      targetFileName
        ? `Document being scanned: "${targetFileName}".`
        : `Documents uploaded: ${files.map((f) => f.name).join(', ')}.`,
      `CRITICAL REQUIREMENT: Extract up to ${exactCount} matching questions from this document text (do not stop early if matching questions exist).`,
      `Rules:`,
      filterRule,
      `2. Read the PDF Answer Key first; set correctOption to the exact Answer Key letter (A/B/C/D). Never guess.`,
      `3. Copy questions & A/B/C/D choices verbatim in exact PDF order (no shuffling/rewriting). Never invent fake questions.`,
      `4. Keep explanation to 1 concise sentence or PDF solution quote. Include exact source fileName, examYear (e.g. "2018 E.C."), examRound (e.g. "Social Science Entrance Exam", "Model Exam", or "" if none), pageNumber, originalQuestionNumber, and sectionHeader.`,
    ];
    if (skipList.length > 0) {
      lines.push(
        `5. ALREADY EXTRACTED (DO NOT REPEAT): ${skipList.join(', ')}. Find ${exactCount} NEW distinct matching questions.`
      );
    }
    return lines.join('\n');
  };

  const { pages, totalChars, scannedFiles } = await gatherAllPdfPages(files);

  const collected: QuizQuestion[] = [];
  const seenKeys = new Set<string>();
  const acceptedPerFile = new Map<string, number>();
  const overflowByFile = new Map<string, QuizQuestion[]>();
  const perFileSoftCap = multipleFiles
    ? Math.max(1, Math.ceil(questionCount / files.length))
    : questionCount;

  const tryAcceptQuestion = (
    rawObj: unknown,
    abortController: AbortController,
    fallbackFileName?: string,
    ignoreSoftCap = false
  ): boolean => {
    if (collected.length >= questionCount) return false;
    const candidate = normalizeExtractedQuestion(
      rawObj,
      collected.length + 1,
      requestedTopic,
      multipleFiles,
      fallbackFileName ?? defaultFileName
    );
    if (!candidate) return false;

    const fileKey = candidate.source.fileName || fallbackFileName || 'default';
    const dedupeKey = `${fileKey}::${candidate.source.pageNumber}::${candidate.source.originalQuestionNumber}::${candidate.question.slice(0, 60).toLowerCase()}`;
    if (seenKeys.has(dedupeKey)) return false;

    seenKeys.add(dedupeKey);

    const currentFileCount = acceptedPerFile.get(fileKey) ?? 0;
    if (multipleFiles && !ignoreSoftCap && currentFileCount >= perFileSoftCap) {
      const queue = overflowByFile.get(fileKey) ?? [];
      queue.push(candidate);
      overflowByFile.set(fileKey, queue);
      return true;
    }

    acceptedPerFile.set(fileKey, currentFileCount + 1);
    const finalized: QuizQuestion = {
      ...candidate,
      id: collected.length + 1,
    };
    collected.push(finalized);
    onQuestion?.(finalized);

    if (collected.length >= questionCount) {
      abortController.abort();
    }
    return true;
  };

  const drainOverflowRoundRobin = () => {
    while (collected.length < questionCount) {
      let addedAny = false;
      for (const [, queue] of overflowByFile.entries()) {
        if (collected.length >= questionCount) break;
        const nextItem = queue.shift();
        if (!nextItem) continue;
        const finalized: QuizQuestion = {
          ...nextItem,
          id: collected.length + 1,
        };
        collected.push(finalized);
        onQuestion?.(finalized);
        addedAny = true;
      }
      if (!addedAny) break;
    }
  };

  const runStreamingCall = async (
    payload: { prompt: string; textContent?: string; inlinePdfBase64?: string },
    abortController: AbortController,
    chunkFileName?: string,
    ignoreSoftCap = false
  ): Promise<void> => {
    let accumulated = '';
    let scanPos = 0;
    let emittedFromStream = 0;

    try {
      await streamQuestionsFromServer({
        prompt: payload.prompt,
        systemInstruction,
        textContent: payload.textContent,
        inlinePdfBase64: payload.inlinePdfBase64,
        signal: abortController.signal,
        onChunkText: (text) => {
          if (abortController.signal.aborted) return;
          accumulated += text;

          const { objects, nextScanPos } = extractCompletedArrayObjects(
            accumulated,
            scanPos
          );
          scanPos = nextScanPos;

          for (const obj of objects) {
            if (
              tryAcceptQuestion(
                obj,
                abortController,
                chunkFileName,
                ignoreSoftCap
              )
            ) {
              emittedFromStream++;
            }
            if (collected.length >= questionCount) break;
          }
        },
      });
    } catch (err) {
      if (abortController.signal.aborted || emittedFromStream > 0) {
        return;
      }
      throw err;
    }

    if (
      emittedFromStream === 0 &&
      accumulated.trim() &&
      !abortController.signal.aborted
    ) {
      try {
        const sanitized = accumulated
          .trim()
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();
        const parsed = JSON.parse(sanitized);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            tryAcceptQuestion(
              item,
              abortController,
              chunkFileName,
              ignoreSoftCap
            );
          }
        }
      } catch {
        // Ignore parse fallback failure if stream ended empty
      }
    }
  };

  try {
    if (totalChars >= MIN_TEXT_CHARS_FOR_LOCAL_EXTRACT) {
      const chunks = buildPayloadChunks(pages);

      const initialController = new AbortController();
      const perChunkTarget =
        chunks.length === 1
          ? questionCount
          : Math.min(
              questionCount,
              Math.max(3, Math.ceil(questionCount / chunks.length) + 3)
            );

      const results = await Promise.allSettled(
        chunks.map((chunk) =>
          runStreamingCall(
            {
              prompt: buildPrompt(perChunkTarget, [], chunk.fileName),
              textContent: chunk.text,
            },
            initialController,
            chunk.fileName,
            false
          )
        )
      );

      drainOverflowRoundRobin();

      if (collected.length === 0) {
        const firstRejected = results.find(
          (r): r is PromiseRejectedResult => r.status === 'rejected'
        );
        if (firstRejected) {
          throw firstRejected.reason;
        }
      }

      for (
        let pass = 0;
        pass < 2 && collected.length > 0 && collected.length < questionCount;
        pass++
      ) {
        const remaining = questionCount - collected.length;
        const skipList = collected.map(
          (q) =>
            `${q.source.fileName ? q.source.fileName + ' ' : ''}P.${q.source.pageNumber} Q#${q.source.originalQuestionNumber}`
        );
        const topUpController = new AbortController();
        const beforeCount = collected.length;

        await Promise.allSettled(
          chunks.map((chunk) =>
            runStreamingCall(
              {
                prompt: buildPrompt(remaining, skipList, chunk.fileName),
                textContent: chunk.text,
              },
              topUpController,
              chunk.fileName,
              true
            )
          )
        );

        drainOverflowRoundRobin();

        if (collected.length === beforeCount) {
          break;
        }
      }
    }

    for (const scanned of scannedFiles) {
      if (collected.length >= questionCount) break;
      if (scanned.size > MAX_INLINE_PDF_BYTES) {
        if (
          collected.length === 0 &&
          totalChars < MIN_TEXT_CHARS_FOR_LOCAL_EXTRACT
        ) {
          throw new Error(
            `"${scanned.name}" exceeds 20 MB and has no extractable text layer.`
          );
        }
        continue;
      }
      const base64Pdf = await readFileAsBase64Cached(scanned);
      const remaining = questionCount - collected.length;
      const skipList = collected.map(
        (q) =>
          `${q.source.fileName ? q.source.fileName + ' ' : ''}P.${q.source.pageNumber} Q#${q.source.originalQuestionNumber}`
      );
      const scanController = new AbortController();
      await runStreamingCall(
        {
          prompt: buildPrompt(remaining, skipList, scanned.name),
          inlinePdfBase64: base64Pdf,
        },
        scanController,
        scanned.name,
        true
      );
    }
  } catch (err) {
    if (collected.length > 0) {
      return collected.slice(0, questionCount);
    }
    const message =
      err instanceof Error ? err.message : 'Unable to reach Gemini API.';
    throw new Error(`Quiz extraction failed: ${message}`);
  }

  if (collected.length === 0) {
    throw new Error(
      `No verbatim questions strictly matching "${requestedTopic}" were found in the uploaded PDF(s).`
    );
  }

  return collected.slice(0, questionCount);
}

const FULL_PDF_CHUNK_CHARS = 14_000;
const FULL_PDF_CHUNK_PAGES = 6;

function buildSequentialChunks(pages: PdfPageData[]): string[] {
  const keyPages = pages.filter((p) => p.isAnswerKey);
  const fallbackKeyPages =
    keyPages.length > 0
      ? keyPages
      : pages.slice(Math.max(0, pages.length - 3));
  const keySet = new Set(
    fallbackKeyPages.map((p) => `${p.fileName}::${p.pageNumber}`)
  );
  const answerKeyBlock = formatPages(fallbackKeyPages);
  const questionPages = pages.filter(
    (p) => !keySet.has(`${p.fileName}::${p.pageNumber}`)
  );
  const activePages = questionPages.length > 0 ? questionPages : pages;

  const chunks: string[] = [];
  let batch: PdfPageData[] = [];
  let batchChars = 0;

  for (const page of activePages) {
    const pageLen = page.text.length;
    if (
      batch.length > 0 &&
      (batch.length >= FULL_PDF_CHUNK_PAGES ||
        batchChars + pageLen > FULL_PDF_CHUNK_CHARS)
    ) {
      chunks.push(
        `${formatPages(batch)}\n\n=== OFFICIAL ANSWER KEY PAGES ===\n${answerKeyBlock}`
      );
      batch = [];
      batchChars = 0;
    }
    batch.push(page);
    batchChars += pageLen;
  }

  if (batch.length > 0) {
    chunks.push(
      `${formatPages(batch)}\n\n=== OFFICIAL ANSWER KEY PAGES ===\n${answerKeyBlock}`
    );
  }

  return chunks;
}

function parseNumericOrder(value: string): number {
  const match = value.match(/\d+/);
  return match ? Number(match[0]) : Number.MAX_SAFE_INTEGER;
}

export interface ExtractAllQuestionsParams {
  file: File;
  onQuestion?: (question: QuizQuestion) => void;
  signal?: AbortSignal;
}

export async function extractAllQuestionsFromPdf({
  file,
  onQuestion,
  signal,
}: ExtractAllQuestionsParams): Promise<QuizQuestion[]> {
  const systemInstruction =
    'Sequential PDF exam extractor. Extract EVERY multiple-choice question in exact order from Question 1 to the end without skipping any question. Preserve exact wording and A-D options, and match exact Answer Key letters.';

  const fullPrompt = [
    'Extract EVERY multiple-choice question present in the provided PDF pages in exact sequential order from the first question to the last question.',
    'Rules:',
    '1. Do NOT filter by topic and do NOT skip any question. Include every single numbered question from start to end of this section.',
    '2. Copy questions and A/B/C/D options verbatim in exact PDF order.',
    '3. Read the OFFICIAL ANSWER KEY PAGES first to set correctOption accurately; if no key exists for a question, determine the verified correct answer.',
    '4. Keep explanation to 1 concise sentence. Include exact pageNumber, originalQuestionNumber, and sectionHeader.',
    '5. Return [] only if there are zero multiple-choice questions on these pages (cover page / instructions only).',
  ].join('\n');

  const { pages, totalChars, scannedFiles } = await gatherAllPdfPages([file]);

  const collected: QuizQuestion[] = [];
  const seenKeys = new Set<string>();

  const acceptOrderedQuestion = (rawObj: unknown): boolean => {
    const candidate = normalizeExtractedQuestion(
      rawObj,
      collected.length + 1,
      'Full PDF Practice',
      false,
      file.name
    );
    if (!candidate) return false;

    const dedupeKey = `${candidate.source.pageNumber}::${candidate.source.originalQuestionNumber}::${candidate.question.slice(0, 60).toLowerCase()}`;
    if (seenKeys.has(dedupeKey)) return false;

    seenKeys.add(dedupeKey);
    collected.push(candidate);
    onQuestion?.(candidate);
    return true;
  };

  if (totalChars >= MIN_TEXT_CHARS_FOR_LOCAL_EXTRACT) {
    const chunks = buildSequentialChunks(pages);
    const chunkBuffers: unknown[][] = new Array(chunks.length)
      .fill(null)
      .map(() => []);
    const chunkDone: boolean[] = new Array(chunks.length).fill(false);
    let nextFlushIndex = 0;

    const flushCompletedChunks = () => {
      while (nextFlushIndex < chunks.length && chunkDone[nextFlushIndex]) {
        const items = [...chunkBuffers[nextFlushIndex]];
        items.sort((a, b) => {
          const objA = (a ?? {}) as Record<string, unknown>;
          const objB = (b ?? {}) as Record<string, unknown>;
          const srcA = (objA.source ?? {}) as Record<string, unknown>;
          const srcB = (objB.source ?? {}) as Record<string, unknown>;
          const pageDiff =
            parseNumericOrder(String(srcA.pageNumber ?? '')) -
            parseNumericOrder(String(srcB.pageNumber ?? ''));
          if (pageDiff !== 0) return pageDiff;
          return (
            parseNumericOrder(String(srcA.originalQuestionNumber ?? '')) -
            parseNumericOrder(String(srcB.originalQuestionNumber ?? ''))
          );
        });
        for (const item of items) {
          acceptOrderedQuestion(item);
        }
        nextFlushIndex++;
      }
    };

    const runChunk = async (chunkIdx: number) => {
      if (signal?.aborted) return;
      const chunkText = chunks[chunkIdx];
      let accumulated = '';
      let scanPos = 0;
      let streamedCount = 0;

      await streamQuestionsFromServer({
        prompt: fullPrompt,
        systemInstruction,
        textContent: chunkText,
        signal,
        onChunkText: (text) => {
          if (signal?.aborted) return;
          accumulated += text;

          const { objects, nextScanPos } = extractCompletedArrayObjects(
            accumulated,
            scanPos
          );
          scanPos = nextScanPos;

          if (objects.length > 0) {
            streamedCount += objects.length;
            if (chunkIdx === 0) {
              for (const obj of objects) {
                acceptOrderedQuestion(obj);
              }
            } else {
              chunkBuffers[chunkIdx].push(...objects);
            }
          }
        },
      });

      if (streamedCount === 0 && accumulated.trim() && !signal?.aborted) {
        try {
          const sanitized = accumulated
            .trim()
            .replace(/^```(?:json)?\s*/i, '')
            .replace(/\s*```$/i, '')
            .trim();
          const parsed = JSON.parse(sanitized);
          if (Array.isArray(parsed)) {
            if (chunkIdx === 0) {
              for (const obj of parsed) {
                acceptOrderedQuestion(obj);
              }
            } else {
              chunkBuffers[chunkIdx].push(...parsed);
            }
          }
        } catch {
          // Ignore malformed tail
        }
      }

      chunkDone[chunkIdx] = true;
      flushCompletedChunks();
    };

    let cursor = 0;
    const workerCount = Math.min(MAX_PARALLEL_CHUNKS, chunks.length);
    const workers = Array.from({ length: workerCount }, async () => {
      while (cursor < chunks.length && !signal?.aborted) {
        const myIndex = cursor++;
        await runChunk(myIndex);
      }
    });

    const settled = await Promise.allSettled(workers);
    if (collected.length === 0) {
      const rejected = settled.find(
        (r): r is PromiseRejectedResult => r.status === 'rejected'
      );
      if (rejected) {
        throw rejected.reason;
      }
    }
  } else if (scannedFiles.length > 0) {
    const scanned = scannedFiles[0];
    if (scanned.size > MAX_INLINE_PDF_BYTES) {
      throw new Error(
        `"${scanned.name}" exceeds 20 MB and has no extractable text layer.`
      );
    }
    const base64Pdf = await readFileAsBase64Cached(scanned);
    let accumulated = '';
    let scanPos = 0;
    let streamedCount = 0;

    await streamQuestionsFromServer({
      prompt: fullPrompt,
      systemInstruction,
      inlinePdfBase64: base64Pdf,
      signal,
      onChunkText: (text) => {
        if (signal?.aborted) return;
        accumulated += text;

        const { objects, nextScanPos } = extractCompletedArrayObjects(
          accumulated,
          scanPos
        );
        scanPos = nextScanPos;

        for (const obj of objects) {
          streamedCount++;
          acceptOrderedQuestion(obj);
        }
      },
    });

    if (streamedCount === 0 && accumulated.trim() && !signal?.aborted) {
      try {
        const sanitized = accumulated
          .trim()
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();
        const parsed = JSON.parse(sanitized);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            acceptOrderedQuestion(item);
          }
        }
      } catch {
        // Ignore parse fallback
      }
    }
  }

  if (collected.length === 0 && !signal?.aborted) {
    throw new Error(
      `No multiple-choice questions could be extracted from "${file.name}".`
    );
  }

  return collected;
}

export async function generateShortNotesFromPdfs({
  files,
  topic,
}: {
  files: File[];
  topic: string;
}): Promise<ShortNotesResult> {
  if (files.length === 0) {
    throw new Error('Please upload at least one PDF file.');
  }

  const { pages, totalChars, scannedFiles } = await gatherAllPdfPages(files);
  const trimmedTopic = topic.trim();
  const scopeLabel = trimmedTopic || 'All Uploaded Study & Exam Files';
  const fileListText = files.map((f, idx) => `${idx + 1}. ${f.name}`).join(', ');

  const prompt = [
    `Generate clear, well-organized, high-yield Short Notes for exam revision across ALL ${files.length} uploaded PDF file(s): ${fileListText}.`,
    trimmedTopic
      ? `Focus strictly on: "${trimmedTopic}" (following Ethiopian Secondary MoE / EUEE curriculum accuracy if applicable).`
      : `Cover ALL major topics, chapters, and tested concepts across EVERY uploaded PDF file.`,
    files.length > 1
      ? `IMPORTANT: You MUST examine and include material from EVERY uploaded PDF (for example, each entrance exam year like 2010 through 2018 E.C.). Group or label sections clearly by PDF / exam year / round and topic so the student can see what came from each uploaded file.`
      : `Include clear section headings and source references from the PDF.`,
    `Make the notes crisp, scannable, and exam-ready: concise bullet points, essential definitions/formulas/dates, and common exam traps.`,
  ].join('\n');

  const inlinePdfParts: Array<{ data: string; mimeType: string }> = [];
  for (const f of scannedFiles) {
    if (f.size <= MAX_INLINE_PDF_BYTES) {
      const b64 = await readFileAsBase64Cached(f);
      inlinePdfParts.push({ mimeType: 'application/pdf', data: b64 });
    }
  }

  let textContent: string | undefined;
  if (totalChars >= MIN_TEXT_CHARS_FOR_LOCAL_EXTRACT) {
    textContent = buildBalancedCombinedText(pages, MAX_COMBINED_NOTES_CHARS);
  } else if (inlinePdfParts.length === 0) {
    throw new Error(
      'Uploaded PDFs exceed 20 MB and have no extractable text layer.'
    );
  }

  const parsed = await generateJsonFromServer<Partial<ShortNotesResult>>({
    prompt,
    systemInstruction:
      'You are an expert study guide author. Synthesize clear, accurate, concise Short Notes strictly grounded in ALL uploaded PDFs, explicitly citing each source PDF and exam year.',
    schemaType: 'short-notes',
    textContent,
    inlinePdfParts,
  });

  return {
    title: String(parsed.title ?? scopeLabel).trim(),
    scopeLabel,
    sourceFiles: files.map((f) => f.name),
    overview: String(parsed.overview ?? '').trim(),
    sections: Array.isArray(parsed.sections) ? parsed.sections : [],
    keyTerms: Array.isArray(parsed.keyTerms) ? parsed.keyTerms : [],
    examTips: Array.isArray(parsed.examTips) ? parsed.examTips : [],
  };
}

export async function askQuestionFromPdfs({
  files,
  userQuestion,
}: {
  files: File[];
  userQuestion: string;
}): Promise<CustomQuestionResult> {
  if (files.length === 0) {
    throw new Error('Please upload at least one PDF file.');
  }
  const cleanPrompt = userQuestion.trim();
  if (!cleanPrompt) {
    throw new Error('Please type a question or instruction to process.');
  }

  const { pages, totalChars, scannedFiles } = await gatherAllPdfPages(files);
  const fileListText = files.map((f, idx) => `${idx + 1}. ${f.name}`).join(', ');

  const instruction = [
    `Student's Exact Request / Question: "${cleanPrompt}"`,
    `Uploaded PDFs (${files.length}): ${fileListText}`,
    `Process EXACTLY what the student asked across ALL uploaded PDF documents.`,
    `Be thorough, accurate, and always state the exact PDF filename, exam year (if present in the file or PDF text), exam round (if present), page number, and original question number for every piece of evidence or question you pull.`,
  ].join('\n');

  const inlinePdfParts: Array<{ data: string; mimeType: string }> = [];
  for (const f of scannedFiles) {
    if (f.size <= MAX_INLINE_PDF_BYTES) {
      const b64 = await readFileAsBase64Cached(f);
      inlinePdfParts.push({ mimeType: 'application/pdf', data: b64 });
    }
  }

  let textContent: string | undefined;
  if (totalChars >= MIN_TEXT_CHARS_FOR_LOCAL_EXTRACT) {
    textContent = buildBalancedCombinedText(pages, 75_000);
  } else if (inlinePdfParts.length === 0) {
    throw new Error(
      'Uploaded PDFs exceed 20 MB and have no extractable text layer.'
    );
  }

  const parsed = await generateJsonFromServer<{
    answer?: string;
    citations?: string[];
  }>({
    prompt: instruction,
    systemInstruction:
      'You are a fast, accurate academic tutor. Explanations may be in Amharic or English (matching the student), while any exam question and its options A–D must always remain strictly in English. Cite the exact PDF file names, exam years, exam rounds, page numbers, and question numbers used.',
    schemaType: 'ask-pdfs',
    textContent,
    inlinePdfParts,
  });

  return {
    prompt: cleanPrompt,
    answer: String(parsed.answer ?? '').trim(),
    citations: Array.isArray(parsed.citations) ? parsed.citations : [],
    sourceFiles: files.map((f) => f.name),
  };
}

function normalizeEsslceYear(raw: string, fallback?: string): EsslceYear {
  const combined = `${raw} ${fallback ?? ''}`;
  if (/\b2016\b/.test(combined)) return '2016 E.C.';
  if (/\b2017\b/.test(combined)) return '2017 E.C.';
  return '2018 E.C.';
}

function normalizeEsslceRound(raw: string, fallback?: string): EsslceRound {
  const combined = `${raw} ${fallback ?? ''}`;
  if (/\bmodel\b/i.test(combined)) return 'Model Exam';
  if (/round\s*2|session\s*2/i.test(combined)) {
    return 'Social Science Entrance Exam - Round 2';
  }
  return 'Social Science Entrance Exam';
}


function normalizeGrade(raw: unknown): EsslceGrade {
  const num = Number(raw);
  if (num === 9 || num === 10 || num === 11 || num === 12) {
    return num;
  }
  return 12;
}

function resolveCurriculumUnit(
  subject: EsslceSubject,
  grade: EsslceGrade,
  rawUnitNumber: unknown,
  rawUnitTitle: string
): { unitNumber: number; unitTitle: string } {
  const gradeUnits = ETHIOPIAN_CURRICULUM[subject][grade];
  const parsedUnit = Number(rawUnitNumber);
  const exactUnit = gradeUnits.find((u) => u.unitNumber === parsedUnit);
  if (exactUnit) {
    return {
      unitNumber: exactUnit.unitNumber,
      unitTitle: exactUnit.title,
    };
  }

  const normalizedTitle = rawUnitTitle.trim().toLowerCase();
  if (normalizedTitle) {
    const titleMatch = gradeUnits.find((u) =>
      u.title.toLowerCase().includes(normalizedTitle) ||
      normalizedTitle.includes(u.title.toLowerCase().slice(0, 18))
    );
    if (titleMatch) {
      return {
        unitNumber: titleMatch.unitNumber,
        unitTitle: titleMatch.title,
      };
    }
  }

  const fallback = gradeUnits[0];
  return {
    unitNumber: fallback.unitNumber,
    unitTitle: fallback.title,
  };
}

export function detectExamYearFromFileName(
  fileName: string
): EsslceYear | 'Auto' {
  if (/\b2016\b/.test(fileName)) return '2016 E.C.';
  if (/\b2017\b/.test(fileName)) return '2017 E.C.';
  if (/\b2018\b/.test(fileName)) return '2018 E.C.';
  return 'Auto';
}

export function detectExamRoundFromFileName(
  fileName: string
): EsslceRound | 'Auto' {
  if (/\bmodel\b/i.test(fileName)) return 'Model Exam';
  const match = fileName.match(
    /\b(?:round|r)[\s_-]*([1-4])\b|\b([1-4])(?:st|nd|rd|th)?[\s_-]*round\b/i
  );
  const digit = match?.[1] || match?.[2];
  if (digit === '2') return 'Social Science Entrance Exam - Round 2';
  if (digit === '1') return 'Social Science Entrance Exam';
  return 'Auto';
}

export interface QueuedExamPdf {
  file: File;
  year: EsslceYear | 'Auto';
  round: EsslceRound | 'Auto';
}

export interface ClassifyProgress {
  completedSteps: number;
  totalSteps: number;
  currentFileName: string;
  foundSoFar: number;
}

export async function classifyEsslceExamPdfs({
  items,
  subject,
  onProgress,
}: {
  items: QueuedExamPdf[];
  subject: EsslceSubject;
  onProgress?: (progress: ClassifyProgress) => void;
}): Promise<BankedExamQuestion[]> {
  if (items.length === 0) {
    throw new Error('Please select at least one exam PDF to classify.');
  }

  const curriculumCatalog = buildCurriculumCatalogPrompt(subject);
  const systemInstruction = `You are an Ethiopian National Entrance Exam (ESSLCE / EUEE) ${subject} curriculum classifier.
Classify EVERY multiple-choice question from the uploaded exam PDF into the exact Ethiopian Ministry of Education (MoE) New Curriculum Grade (9, 10, 11, or 12) and Unit number (1 to ${ESSLCE_GRADES.includes(12) ? 9 : 8}).
Preserve every question and option A-D verbatim, match the exact Answer Key letter from the PDF's own answer key, and record exact examYear (2016 E.C., 2017 E.C., or 2018 E.C.), examRound ("Social Science Entrance Exam", "Social Science Entrance Exam - Round 2", or "Model Exam"), pageNumber, and originalQuestionNumber.`;

  const allBanked: BankedExamQuestion[] = [];
  const seenKeys = new Set<string>();
  const now = Date.now();

  // Pre-extract text per PDF independently so answer keys stay isolated per file/round
  const fileWork: Array<{
    item: QueuedExamPdf;
    chunks: PayloadChunk[];
    isScanned: boolean;
  }> = [];

  for (const item of items) {
    const pages = await extractPagesFromPdfCached(item.file).catch(
      () => [] as PdfPageData[]
    );
    const chars = pages.reduce(
      (sum, p) => sum + p.text.replace(/\s+/g, '').length,
      0
    );
    if (chars >= MIN_TEXT_CHARS_FOR_LOCAL_EXTRACT) {
      const chunks = buildPayloadChunksForSingleFile(item.file.name, pages);
      fileWork.push({ item, chunks, isScanned: false });
    } else {
      fileWork.push({
        item,
        chunks: [{ fileName: item.file.name, text: '' }],
        isScanned: true,
      });
    }
  }

  const totalSteps = fileWork.reduce((sum, w) => sum + w.chunks.length, 0);
  let completedSteps = 0;

  for (const work of fileWork) {
    const { item, chunks, isScanned } = work;
    const yearInstruction =
      item.year !== 'Auto'
        ? `Exam Year for this PDF is explicitly "${item.year}".`
        : `Detect the exact Ethiopian Calendar exam year ("2016 E.C.", "2017 E.C.", or "2018 E.C.") from the PDF header or filename "${item.file.name}".`;
    const roundInstruction =
      item.round !== 'Auto'
        ? `Exam Round for this PDF is explicitly "${item.round}".`
        : `Detect the exact exam designation ("Social Science Entrance Exam", "Social Science Entrance Exam - Round 2", or "Model Exam") from the PDF header or filename "${item.file.name}".`;

    const buildClassifyPrompt = () =>
      [
        `Subject: ${subject}`,
        `Document Filename: "${item.file.name}"`,
        yearInstruction,
        roundInstruction,
        ``,
        curriculumCatalog,
        ``,
        `TASK:`,
        `1. Extract EVERY multiple-choice question in these pages verbatim (exact question & A/B/C/D options, never fabricate questions).`,
        `2. Match each question's correctOption strictly against this PDF's OFFICIAL ANSWER KEY PAGES (never guess).`,
        `3. Classify EVERY question to its exact matching Grade (9, 10, 11, or 12) and Unit (unitNumber & exact unitTitle from the MoE syllabus catalog above).`,
        `4. Include source.fileName ("${item.file.name}"), source.examYear, source.examRound, source.pageNumber, source.originalQuestionNumber, and 1 concise sentence explanation.`,
      ].join('\n');

    const normalizeRawClassifiedList = (rawList: unknown[]) => {
      for (const rawObj of rawList) {
        if (!rawObj || typeof rawObj !== 'object') continue;
        const obj = rawObj as Record<string, unknown>;
        const baseQ = normalizeExtractedQuestion(
          obj,
          allBanked.length + 1,
          subject,
          true,
          item.file.name
        );
        if (!baseQ) continue;

        const grade = normalizeGrade(obj.grade);
        const { unitNumber, unitTitle } = resolveCurriculumUnit(
          subject,
          grade,
          obj.unitNumber,
          String(obj.unitTitle ?? '')
        );

        const resolvedYear: EsslceYear =
          item.year !== 'Auto'
            ? item.year
            : normalizeEsslceYear(
                String(obj.examYear ?? baseQ.source.examYear ?? ''),
                item.file.name
              );

        const resolvedRound: EsslceRound =
          item.round !== 'Auto'
            ? item.round
            : normalizeEsslceRound(
                String(obj.examRound ?? baseQ.source.examRound ?? ''),
                item.file.name
              );

        const dedupeKey = `${subject}::${resolvedYear}::${resolvedRound}::${baseQ.source.originalQuestionNumber}::${baseQ.question.slice(0, 80).toLowerCase()}`;
        if (seenKeys.has(dedupeKey)) continue;
        seenKeys.add(dedupeKey);

        const banked: BankedExamQuestion = {
          ...baseQ,
          bankId: `bank_${now}_${allBanked.length + 1}_${Math.random().toString(36).slice(2, 7)}`,
          subject,
          grade,
          unitNumber,
          unitTitle,
          examYear: resolvedYear,
          examRound: resolvedRound,
          importedAt: now,
          subtopic: `Grade ${grade} · Unit ${unitNumber}`,
          source: {
            ...baseQ.source,
            fileName: item.file.name,
            examYear: resolvedYear,
            examRound: resolvedRound,
            sectionHeader: `Grade ${grade} Unit ${unitNumber}: ${unitTitle}`,
          },
        };

        allBanked.push(banked);
      }
    };

    if (isScanned) {
      onProgress?.({
        completedSteps,
        totalSteps,
        currentFileName: item.file.name,
        foundSoFar: allBanked.length,
      });

      if (item.file.size > MAX_INLINE_PDF_BYTES) {
        throw new Error(
          `"${item.file.name}" exceeds 20 MB and has no extractable text layer.`
        );
      }

      const b64 = await readFileAsBase64Cached(item.file);
      const result = await generateJsonFromServer<unknown[]>({
        prompt: buildClassifyPrompt(),
        systemInstruction,
        schemaType: 'classify-esslce',
        inlinePdfParts: [{ mimeType: 'application/pdf', data: b64 }],
      });

      if (Array.isArray(result)) {
        normalizeRawClassifiedList(result);
      }
      completedSteps++;
      onProgress?.({
        completedSteps,
        totalSteps,
        currentFileName: item.file.name,
        foundSoFar: allBanked.length,
      });
    } else {
      for (const chunk of chunks) {
        onProgress?.({
          completedSteps,
          totalSteps,
          currentFileName: item.file.name,
          foundSoFar: allBanked.length,
        });

        const result = await generateJsonFromServer<unknown[]>({
          prompt: buildClassifyPrompt(),
          systemInstruction,
          schemaType: 'classify-esslce',
          textContent: chunk.text,
        });

        if (Array.isArray(result)) {
          normalizeRawClassifiedList(result);
        }

        completedSteps++;
        onProgress?.({
          completedSteps,
          totalSteps,
          currentFileName: item.file.name,
          foundSoFar: allBanked.length,
        });
      }
    }
  }

  if (allBanked.length === 0) {
    throw new Error(
      `No ${subject} multiple-choice questions could be extracted from the uploaded PDF(s).`
    );
  }

  return allBanked;
}

export async function findEsslceOnlineByUnit(params: {
  subject: EsslceSubject;
  grade: EsslceGrade;
  unitNumber: number;
  unitTitle: string;
  unitSummary: string;
}): Promise<OnlineExamSearchResult> {
  const response = await fetch(apiUrl('/api/gemini/find-esslce-online'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    throw new Error(await readErrorFromResponse(response));
  }

  const raw = (await response.json()) as {
    summaryNote?: string;
    questions?: unknown[];
    sources?: Array<{ title: string; uri: string }>;
    error?: string;
  };

  if (raw.error) {
    throw new Error(raw.error);
  }

  const now = Date.now();
  const bankedQuestions: BankedExamQuestion[] = [];
  const rawQuestions = Array.isArray(raw.questions) ? raw.questions : [];

  rawQuestions.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const obj = item as Record<string, unknown>;
    const normalized = normalizeExtractedQuestion(
      {
        ...obj,
        source: {
          fileName: String(obj.sourceUrl ?? '').trim() || 'Online ESSLCE Archive',
          examYear: obj.examYear,
          examRound: obj.examRound,
          sourceUrl: obj.sourceUrl,
          pageNumber: obj.pageNumber ?? 'Web',
          originalQuestionNumber: obj.originalQuestionNumber ?? `${idx + 1}`,
          sectionHeader: `Grade ${params.grade} Unit ${params.unitNumber}: ${params.unitTitle}`,
        },
      },
      idx + 1,
      params.unitTitle,
      true,
      'Online ESSLCE Archive'
    );
    if (!normalized) return;

    const examYear = normalizeEsslceYear(String(obj.examYear ?? ''));
    const examRound = normalizeEsslceRound(String(obj.examRound ?? ''));
    const sourceUrl = String(obj.sourceUrl ?? '').trim() || undefined;

    bankedQuestions.push({
      ...normalized,
      bankId: `web_${now}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
      subject: params.subject,
      grade: params.grade,
      unitNumber: params.unitNumber,
      unitTitle: params.unitTitle,
      examYear,
      examRound,
      importedAt: now,
      subtopic: `Grade ${params.grade} · Unit ${params.unitNumber}`,
      source: {
        ...normalized.source,
        fileName: sourceUrl
          ? (() => {
              try {
                return new URL(sourceUrl).hostname.replace(/^www\./, '');
              } catch {
                return 'Online ESSLCE Archive';
              }
            })()
          : 'Online ESSLCE Archive',
        examYear,
        examRound,
        sourceUrl,
        sectionHeader: `Grade ${params.grade} Unit ${params.unitNumber}: ${params.unitTitle}`,
      },
    });
  });

  return {
    questions: bankedQuestions,
    summaryNote: String(raw.summaryNote ?? '').trim(),
    sources: Array.isArray(raw.sources) ? raw.sources : [],
  };
}

export async function predict2019ExamForUnit(params: {
  subject: EsslceSubject;
  grade: EsslceGrade;
  unitNumber: number;
  unitTitle: string;
  unitSummary: string;
  count: number;
  existingQuestions?: string[];
}): Promise<{
  trendSummary: string;
  questions: PredictedExamQuestion[];
}> {
  const response = await fetch(apiUrl('/api/gemini/predict-2019-unit'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    let errMsg = `Prediction failed (${response.status})`;
    try {
      const errData = (await response.json()) as { error?: string };
      if (errData?.error) errMsg = errData.error;
    } catch {
      // Ignore parse fallback
    }
    throw new Error(errMsg);
  }

  const raw = (await response.json()) as {
    trendSummary?: string;
    questions?: unknown[];
  };

  const list = Array.isArray(raw.questions) ? raw.questions : [];
  const now = Date.now();
  const predicted: PredictedExamQuestion[] = [];

  list.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const obj = item as Record<string, unknown>;
    const normalized = normalizeExtractedQuestion(
      {
        ...obj,
        source: {
          fileName: '2019 E.C. ESSLCE Predictor (2014–2018 Pattern)',
          examYear: '2019 E.C. (Predicted)',
          examRound: '2019 E.C. Forecast Exam',
          pageNumber: 'AI Forecast',
          originalQuestionNumber: `P${idx + 1}`,
          sectionHeader: `Grade ${params.grade} Unit ${params.unitNumber}: ${params.unitTitle}`,
        },
      },
      now + idx,
      params.unitTitle,
      true,
      '2019 E.C. ESSLCE Predictor'
    );
    if (!normalized) return;
    const ethiopicRe = /[\u1200-\u137F\u1380-\u139F\u2D80-\u2DDF]/;
    if (
      ethiopicRe.test(normalized.question) ||
      ethiopicRe.test(normalized.options.A) ||
      ethiopicRe.test(normalized.options.B) ||
      ethiopicRe.test(normalized.options.C) ||
      ethiopicRe.test(normalized.options.D)
    ) {
      return;
    }

    const trendBasis =
      String(obj.trendBasis ?? '').trim() ||
      '2014–2018 E.C. EAES Pattern Forecast';
    const subtopic =
      String(obj.subtopic ?? '').trim() ||
      `Grade ${params.grade} · Unit ${params.unitNumber}`;

    predicted.push({
      ...normalized,
      predictId: `pred2019_${params.subject}_g${params.grade}_u${params.unitNumber}_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      subject: params.subject,
      grade: params.grade,
      unitNumber: params.unitNumber,
      unitTitle: params.unitTitle,
      trendBasis,
      subtopic,
      createdAt: now,
      source: {
        ...normalized.source,
        examYear: '2019 E.C. (Predicted)',
        examRound: trendBasis,
        originalQuestionNumber: `P${idx + 1}`,
        sectionHeader: `Grade ${params.grade} Unit ${params.unitNumber}: ${params.unitTitle}`,
      },
    });
  });

  if (predicted.length === 0) {
    throw new Error(
      'No valid predicted questions were returned. Please try again.'
    );
  }

  return {
    trendSummary: String(raw.trendSummary ?? '').trim(),
    questions: predicted,
  };
}

