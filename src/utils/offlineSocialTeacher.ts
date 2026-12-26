import {
  ESSLCE_GRADES,
  ESSLCE_SUBJECTS,
  ETHIOPIAN_CURRICULUM,
} from '../data/ethiopianCurriculum';
import {
  BUILTIN_PREDICTED_2019,
  BUILTIN_PREDICTED_2019_META,
} from '../data/predicted2019Bank';
import type {
  BankedExamQuestion,
  CurriculumUnit,
  EsslceGrade,
  EsslceSubject,
  PredictedExamQuestion,
  StudyNoteItem,
} from '../types/quiz';
import { BUILTIN_EXAM_BANK } from './examBankStorage';
import { makePredictedUnitKey } from './predictorStorage';

export interface TeacherScope {
  grade?: EsslceGrade | null;
  subject?: EsslceSubject | null;
  unitNumber?: number | null;
}

export interface OfflineMatchResult {
  unit: CurriculumUnit | null;
  grade: EsslceGrade | null;
  subject: EsslceSubject | null;
  unitMetaSummary: string | null;
  archiveExamples: BankedExamQuestion[];
  predictedExamples: PredictedExamQuestion[];
  matchedStudentNotes: StudyNoteItem[];
}

export interface OfflineTeacherReply {
  text: string;
  suggestedTitle: string;
  suggestedAmharicNote?: string;
  matchedUnitLabel: string | null;
  match: OfflineMatchResult;
}

interface IndexedUnit {
  subject: EsslceSubject;
  grade: EsslceGrade;
  unit: CurriculumUnit;
  unitKey: string;
  searchable: string;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'about', 'what', 'when', 'where', 'which',
  'who', 'why', 'how', 'can', 'you', 'please', 'tell', 'give', 'show',
  'explain', 'teach', 'example', 'examples', 'note', 'notes', 'lesson',
  'more', 'from', 'into', 'this', 'that', 'these', 'those', 'are', 'was',
  'were', 'have', 'has', 'had', 'does', 'did', 'will', 'would', 'could',
  'should', 'unit', 'grade', 'social', 'science', 'stream', 'study',
  'make', 'need', 'want', 'help', 'know', 'understand', 'meaning', 'define',
]);

// Amharic / Ethiopic keyword hints mapped to English curriculum search terms
const AMHARIC_TOPIC_MAP: Array<[RegExp, string[]]> = [
  [/አድዋ|ዓድዋ/, ['adwa', 'menelik', 'italian', 'ethiopia']],
  [/ቴዎድሮስ/, ['tewodros', 'reunification', 'centralization']],
  [/ዮሐንስ/, ['yohannes', 'hewett', 'metemma']],
  [/ምኒልክ/, ['menelik', 'wuchale', 'adwa', 'addis ababa']],
  [/ኃይለ\s*ሥላሴ|ሀይለ\s*ስላሴ|ሃይለ\s*ስላሴ/, ['haile selassie', 'imperial', 'constitution']],
  [/ደርግ/, ['derg', 'revolution', '1974', 'mengistu']],
  [/ፋሺስት|ጣልያን|ኢጣልያ/, ['fascist', 'italian', 'patriotic resistance', '1936']],
  [/አክሱም/, ['aksum', 'axum', 'ezana', 'trade']],
  [/ዛግዌ|ላሊበላ/, ['zagwe', 'lalibela']],
  [/ጎንደር/, ['gondarine', 'gondar', 'fasilides']],
  [/ዘመነ\s*መሳፍንት/, ['zemene mesafint', 'princes']],
  [/ኦሮሞ/, ['oromo', 'gadaa', 'population movement']],
  [/ሰሎሞን/, ['solomonic', 'yikuno amlak']],
  [/ግራኝ|አሕመድ|አህመድ|አዳል/, ['adal', 'imam ahmad', 'christian highland']],
  [/ውጫሌ/, ['wuchale', 'treaty', 'article xvii']],
  [/ቅኝ\s*ግዛት|አፍሪካ/, ['colonial', 'berlin conference', 'scramble']],
  [/ኢንዱስትሪ|አብዮት/, ['industrial revolution', 'capitalism']],
  [/ፈረንሳይ/, ['french revolution']],
  [/አሜሪካ/, ['american', 'civil war', 'independence']],
  [/አንደኛ\s*ዓለም|ሁለተኛ\s*ዓለም|ዓለም\s*ጦርነት/, ['world war']],
  [/ቀዝቃዛ\s*ጦርነት/, ['cold war']],
  [/ግብር|ታክስ|ፋይናንስ/, ['tax', 'taxation', 'fiscal policy']],
  [/ዋጋ\s*ግሽበት|ግሽበት/, ['inflation', 'price level', 'cpi']],
  [/ሥራ\s*አጥነት|ስራ\s*አጥነት/, ['unemployment']],
  [/ፍላጎት/, ['demand', 'elasticity']],
  [/አቅርቦት/, ['supply', 'equilibrium']],
  [/ገበያ/, ['market', 'equilibrium', 'competition']],
  [/ገንዘብ|ባንክ|ሞኒተሪ/, ['money', 'banking', 'monetary policy', 'central bank']],
  [/ጂዲፒ|ጠቅላላ\s*የሀገር\s*ውስጥ/, ['gdp', 'gnp', 'national income']],
  [/ድህነት|ልማት/, ['poverty', 'development', 'inequality']],
  [/ንግድ|ዓለም\s*አቀፍ/, ['trade', 'balance of payments', 'exchange rate']],
  [/በጀት|መንግሥት\s*ወጪ/, ['budget', 'deficit', 'fiscal']],
  [/አየር\s*ንብረት|ዝናብ|ሙቀት/, ['climate', 'temperature', 'rainfall', 'agro-climatic']],
  [/አባይ|ወንዝ|ሐይቅ|ሃይቅ/, ['river', 'nile', 'abay', 'drainage', 'lakes']],
  [/ስምጥ\s*ሸለቆ/, ['rift valley', 'tectonic']],
  [/ሕዝብ|ህዝብ|ስነ\s*ሕዝብ/, ['population', 'fertility', 'migration', 'density']],
  [/አፈር|መሸርሸር/, ['soil', 'erosion', 'conservation']],
  [/ደን|ተክል|እጽዋት/, ['vegetation', 'forest', 'ecosystem']],
  [/እርሻ|ግብርና/, ['agriculture', 'farming']],
  [/ካርታ|ስኬል|ኮንቱር/, ['map', 'scale', 'contour', 'relief', 'gis']],
  [/ምድር|ፕሌት|መሬት\s*መንቀጥቀጥ|እሳተ\s*ገሞራ/, ['plate tectonics', 'earthquake', 'volcanism', 'landform']],
  [/ውቅያኖስ|ከባቢ\s*አየር/, ['atmosphere', 'ocean', 'wind']],
  [/ታሪክ/, ['history']],
  [/ጂኦግራፊ|መልክዓ\s*ምድር/, ['geography']],
  [/ኢኮኖሚክስ|ኢኮኖሚ/, ['economics']],
];

// Lazy-initialized unit catalog index
let cachedUnitsIndex: IndexedUnit[] | null = null;
function getUnitsIndex(): IndexedUnit[] {
  if (cachedUnitsIndex) return cachedUnitsIndex;
  const list: IndexedUnit[] = [];
  for (const subject of ESSLCE_SUBJECTS) {
    for (const grade of ESSLCE_GRADES) {
      for (const unit of ETHIOPIAN_CURRICULUM[subject][grade]) {
        const unitKey = makePredictedUnitKey(subject, grade, unit.unitNumber);
        const meta = BUILTIN_PREDICTED_2019_META[unitKey]?.trendSummary ?? '';
        list.push({
          subject,
          grade,
          unit,
          unitKey,
          searchable: `${subject} grade ${grade} unit ${unit.unitNumber} ${unit.title} ${unit.summary} ${meta}`.toLowerCase(),
        });
      }
    }
  }
  cachedUnitsIndex = list;
  return list;
}

function extractQueryTerms(raw: string): {
  tokens: string[];
  gradeHint: EsslceGrade | null;
  subjectHint: EsslceSubject | null;
  unitHint: number | null;
  wantsQuiz: boolean;
  isGreeting: boolean;
  wantsAmharicHint: boolean;
} {
  const lower = raw.toLowerCase().trim();
  const wantsAmharicHint = /[\u1200-\u137F]/.test(raw);

  const isGreeting =
    /^(hi|hello|hey|selam|good\s+(morning|afternoon|evening)|greetings|thank(s| you)|ok|okay|ሰላም|እንዴት\s*ነህ|እንዴት\s*ነሽ|አመሰግናለሁ)[\s!.,?]*$/i.test(
      lower
    );

  const wantsQuiz =
    /\b(quiz|mcq|multiple choice|test me|give me (a )?question|practice question|past question|exam question|questions)\b|ጥያቄ|ፈተና/i.test(
      lower
    );

  let gradeHint: EsslceGrade | null = null;
  const gradeMatch = lower.match(/\b(?:grade|g)\s*(9|10|11|12)\b/);
  if (gradeMatch) {
    gradeHint = Number(gradeMatch[1]) as EsslceGrade;
  }

  let subjectHint: EsslceSubject | null = null;
  if (/\bhistory\b|ታሪክ/i.test(raw)) subjectHint = 'History';
  else if (/\bgeography|geo\b|ጂኦግራፊ/i.test(raw)) subjectHint = 'Geography';
  else if (/\beconomics|econ\b|ኢኮኖሚ/i.test(raw)) subjectHint = 'Economics';

  let unitHint: number | null = null;
  const unitMatch = lower.match(/\b(?:unit|chapter|u)\s*(\d{1,2})\b/);
  if (unitMatch) {
    const n = Number(unitMatch[1]);
    if (n >= 1 && n <= 12) unitHint = n;
  }

  const expanded: string[] = [];
  for (const [pattern, mapped] of AMHARIC_TOPIC_MAP) {
    if (pattern.test(raw)) {
      expanded.push(...mapped);
    }
  }

  const rawWords = lower
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));

  const uniqueTokens = Array.from(new Set([...rawWords, ...expanded]));
  return {
    tokens: uniqueTokens,
    gradeHint,
    subjectHint,
    unitHint,
    wantsQuiz,
    isGreeting,
    wantsAmharicHint,
  };
}

function scoreTextMatch(text: string, tokens: string[]): number {
  if (tokens.length === 0) return 0;
  const hay = text.toLowerCase();
  let score = 0;
  for (const tok of tokens) {
    if (tok.includes(' ')) {
      if (hay.includes(tok)) score += 6;
    } else if (hay.includes(tok)) {
      score += tok.length >= 6 ? 3 : 2;
    }
  }
  return score;
}

function cleanExplanationSentence(explanation: string): string {
  return explanation
    .replace(/\s+/g, ' ')
    .replace(
      /\b(Therefore,\s*)?(Option|Choice)\s+[A-D]\s+is\s+(the\s+)?correct(\s+answer)?\.?/gi,
      ''
    )
    .replace(/\b(Why other options are wrong|Distractor check|Trap):.*$/i, '')
    .trim();
}

export function matchOfflineKnowledge(
  query: string,
  scope?: TeacherScope,
  studentNotes: StudyNoteItem[] = []
): OfflineMatchResult {
  const parsed = extractQueryTerms(query);
  const effGrade = parsed.gradeHint ?? scope?.grade ?? null;
  const effSubject = parsed.subjectHint ?? scope?.subject ?? null;
  const effUnit = parsed.unitHint ?? scope?.unitNumber ?? null;

  const units = getUnitsIndex();
  let bestUnit: IndexedUnit | null = null;
  let bestUnitScore = -1;

  for (const item of units) {
    let score = scoreTextMatch(item.searchable, parsed.tokens);
    // Boost strong exact title matches
    if (parsed.tokens.length > 0) {
      const titleLower = item.unit.title.toLowerCase();
      for (const tok of parsed.tokens) {
        if (titleLower.includes(tok)) score += 3;
      }
    }
    if (effSubject && item.subject === effSubject) score += 5;
    if (effGrade && item.grade === effGrade) score += 4;
    if (effUnit && item.unit.unitNumber === effUnit) score += 6;
    if (effSubject && effGrade && effUnit && item.subject === effSubject && item.grade === effGrade && item.unit.unitNumber === effUnit) {
      score += 18;
    }

    if (score > bestUnitScore) {
      bestUnitScore = score;
      bestUnit = item;
    }
  }

  // Pick concrete matching questions from the real 2016-2018 archive bank
  const archiveCandidates: Array<{ q: BankedExamQuestion; s: number }> = [];
  for (const q of BUILTIN_EXAM_BANK) {
    if (effSubject && !parsed.tokens.length && q.subject !== effSubject) continue;
    let s = scoreTextMatch(
      `${q.question} ${q.subtopic ?? ''} ${q.explanation} ${q.unitTitle}`,
      parsed.tokens
    );
    if (bestUnit && q.subject === bestUnit.subject && q.grade === bestUnit.grade && q.unitNumber === bestUnit.unit.unitNumber) {
      s += 4;
    } else if (effSubject && q.subject === effSubject) {
      s += 2;
    }
    if (s >= 2) {
      archiveCandidates.push({ q, s });
    }
  }
  archiveCandidates.sort((a, b) => b.s - a.s);
  const archiveExamples = archiveCandidates.slice(0, 4).map((x) => x.q);

  // Pick concrete matching explanations from the 3,960-question 2019 offline bank
  const predCandidates: Array<{ q: PredictedExamQuestion; s: number }> = [];
  for (const q of BUILTIN_PREDICTED_2019) {
    if (bestUnit && q.subject === bestUnit.subject && q.grade === bestUnit.grade && q.unitNumber === bestUnit.unit.unitNumber) {
      const s =
        scoreTextMatch(`${q.question} ${q.subtopic ?? ''} ${q.explanation}`, parsed.tokens) + 5;
      predCandidates.push({ q, s });
    } else if (parsed.tokens.length > 0) {
      const s = scoreTextMatch(`${q.question} ${q.subtopic ?? ''} ${q.unitTitle}`, parsed.tokens);
      if (s >= 4) predCandidates.push({ q, s });
    }
  }
  predCandidates.sort((a, b) => b.s - a.s);
  const predictedExamples = predCandidates.slice(0, 5).map((x) => x.q);

  // If no unit matched strongly by query, fall back to the top question's unit
  let finalUnit = bestUnit;
  if ((!finalUnit || bestUnitScore < 3) && (archiveExamples[0] || predictedExamples[0])) {
    const src = archiveExamples[0] ?? predictedExamples[0];
    finalUnit =
      units.find(
        (u) =>
          u.subject === src.subject &&
          u.grade === src.grade &&
          u.unit.unitNumber === src.unitNumber
      ) ?? finalUnit;
  }

  const matchedStudentNotes = finalUnit
    ? studentNotes.filter(
        (n) =>
          n.subject === finalUnit.subject &&
          n.grade === finalUnit.grade &&
          n.unitNumber === finalUnit.unit.unitNumber
      )
    : [];

  return {
    unit: finalUnit?.unit ?? null,
    grade: finalUnit?.grade ?? effGrade,
    subject: finalUnit?.subject ?? effSubject,
    unitMetaSummary: finalUnit
      ? (BUILTIN_PREDICTED_2019_META[finalUnit.unitKey]?.trendSummary ?? null)
      : null,
    archiveExamples,
    predictedExamples,
    matchedStudentNotes,
  };
}

export function generateOfflineTeacherReply(
  query: string,
  scope?: TeacherScope,
  studentNotes: StudyNoteItem[] = []
): OfflineTeacherReply {
  const parsed = extractQueryTerms(query);
  const match = matchOfflineKnowledge(query, scope, studentNotes);

  if (parsed.isGreeting) {
    const scopeHint =
      scope?.grade && scope?.subject && scope?.unitNumber
        ? `Grade ${scope.grade} ${scope.subject} Unit ${scope.unitNumber}`
        : 'any Grade 9–12 History, Geography, or Economics topic';
    return {
      text: [
        parsed.wantsAmharicHint
          ? 'ሰላም! I am your **Social Note AI** teacher, ready offline right now.'
          : 'Hey! I am your **Social Note AI** teacher, ready offline right now.',
        '',
        `Ask me to **teach, explain, or give examples** for **${scopeHint}** (in English or Amharic). When your phone has internet access, I automatically give even deeper teaching and extra examples.`,
        '',
        '**Try asking:**',
        '- "Teach me the Battle of Adwa with examples"',
        '- "Explain Fiscal Policy & Taxation (Grade 12 Economics)"',
        '- "Give examples of Ethiopian agro-climatic zones"',
      ].join('\n'),
      suggestedTitle: 'Social Note AI Overview',
      matchedUnitLabel: null,
      match,
    };
  }

  const lines: string[] = [];
  const unitLabel =
    match.unit && match.grade && match.subject
      ? `Grade ${match.grade} ${match.subject} · Unit ${match.unit.unitNumber}`
      : 'Ethiopian Grades 9–12 Social Science';

  if (match.unit && match.grade && match.subject) {
    lines.push(`### ${unitLabel}: ${match.unit.title}`);
    lines.push('');
    lines.push(`**Overview:** ${match.unit.summary}`);
  } else {
    lines.push('### Social Science Study Lesson (Grades 9–12)');
    lines.push('');
    lines.push(
      'Here is what I found across the Grade 9–12 History, Geography, and Economics offline syllabus bank:'
    );
  }

  // If student explicitly asked for practice questions, show 2–3 real English MCQs
  if (parsed.wantsQuiz) {
    const qPool: Array<{
      label: string;
      question: string;
      options: Record<'A' | 'B' | 'C' | 'D', string>;
      correctOption: 'A' | 'B' | 'C' | 'D';
      explanation: string;
    }> = [
      ...match.archiveExamples.slice(0, 2).map((q) => ({
        label: `${q.examYear} Entrance Exam`,
        question: q.question,
        options: q.options,
        correctOption: q.correctOption,
        explanation: q.explanation,
      })),
      ...match.predictedExamples.slice(0, 2).map((q) => ({
        label: `Grade ${q.grade} Unit ${q.unitNumber} Practice`,
        question: q.question,
        options: q.options,
        correctOption: q.correctOption,
        explanation: q.explanation,
      })),
    ].slice(0, 3);

    if (qPool.length > 0) {
      lines.push('');
      lines.push('**Practice Examples (English):**');
      qPool.forEach((item, idx) => {
        lines.push('');
        lines.push(`**${idx + 1}. (${item.label})** ${item.question}`);
        lines.push(`- A) ${item.options.A}`);
        lines.push(`- B) ${item.options.B}`);
        lines.push(`- C) ${item.options.C}`);
        lines.push(`- D) ${item.options.D}`);
        lines.push(`- **Answer:** ${item.correctOption}) ${item.options[item.correctOption]} — ${cleanExplanationSentence(item.explanation)}`);
      });
    }
  } else {
    // Teaching mode: distill key ideas + real concrete worked examples (no unsolicited quiz dump!)
    const seenPoints = new Set<string>();
    const keyTakeaways: string[] = [];

    const combinedSources = [
      ...match.archiveExamples.map((q) => ({
        subtopic: q.subtopic || q.unitTitle,
        correctText: q.correctOptionText || q.options[q.correctOption],
        explanation: cleanExplanationSentence(q.explanation),
        question: q.question,
        badge: `${q.examYear} · G${q.grade} U${q.unitNumber}`,
      })),
      ...match.predictedExamples.map((q) => ({
        subtopic: q.subtopic || q.unitTitle,
        correctText: q.correctOptionText || q.options[q.correctOption],
        explanation: cleanExplanationSentence(q.explanation),
        question: q.question,
        badge: `G${q.grade} ${q.subject} U${q.unitNumber}`,
      })),
    ];

    for (const src of combinedSources) {
      if (!src.explanation || src.explanation.length < 25) continue;
      const key = src.explanation.slice(0, 48).toLowerCase();
      if (seenPoints.has(key)) continue;
      seenPoints.add(key);
      keyTakeaways.push(
        `**${src.subtopic}:** ${src.explanation}`
      );
      if (keyTakeaways.length >= 3) break;
    }

    if (keyTakeaways.length > 0) {
      lines.push('');
      lines.push('**Key Points to Learn:**');
      for (const pt of keyTakeaways) {
        lines.push(`- ${pt}`);
      }
    }

    // Concrete Worked Examples (teach by example!)
    const examples = combinedSources.slice(0, 2);
    if (examples.length > 0) {
      lines.push('');
      lines.push('**Worked Examples:**');
      examples.forEach((ex, i) => {
        lines.push(
          `${i + 1}. **Example (${ex.badge}):** *${ex.question}*\n   → **Key Answer:** ${ex.correctText}\n   → **Why:** ${ex.explanation}`
        );
      });
    }
  }

  if (match.matchedStudentNotes.length > 0) {
    lines.push('');
    lines.push(
      `**From Your Social Notes:** You already saved **${match.matchedStudentNotes.length}** note${match.matchedStudentNotes.length === 1 ? '' : 's'} in this unit (${match.matchedStudentNotes.filter((n) => n.completed).length} marked finished).`
    );
  }

  lines.push('');
  lines.push(
    '*Offline lesson built from the Grade 9–12 curriculum & exam bank. When you have internet access, ask again or tap **Teach Deeper Online** for expanded explanations and more examples.*'
  );

  const suggestedTitle =
    match.unit?.title && match.subject
      ? `${match.unit.title}: ${match.unit.summary.split('.')[0]}.`
      : query.trim().slice(0, 140);

  const firstExampleText = match.archiveExamples[0]
    ? `${match.archiveExamples[0].correctOptionText} — ${cleanExplanationSentence(match.archiveExamples[0].explanation)}`
    : match.predictedExamples[0]
      ? `${match.predictedExamples[0].correctOptionText} — ${cleanExplanationSentence(match.predictedExamples[0].explanation)}`
      : '';

  return {
    text: lines.join('\n'),
    suggestedTitle: suggestedTitle.slice(0, 220),
    suggestedAmharicNote: firstExampleText ? firstExampleText.slice(0, 500) : '',
    matchedUnitLabel: unitLabel,
    match,
  };
}

/**
 * Builds a concise grounded prompt sent to the online Gemini endpoint so online
 * replies expand deeply on the exact Ethiopian Grade 9-12 unit and real examples.
 */
export function buildOnlineDeepTeachPrompt(
  userQuestion: string,
  match: OfflineMatchResult,
  scope?: TeacherScope
): string {
  const ctxLines: string[] = [];
  if (match.unit && match.grade && match.subject) {
    ctxLines.push(
      `Relevant Ethiopian Curriculum Unit: Grade ${match.grade} ${match.subject} Unit ${match.unit.unitNumber} — "${match.unit.title}" (${match.unit.summary}).`
    );
  } else if (scope?.grade && scope?.subject && scope?.unitNumber) {
    ctxLines.push(
      `Active Study Scope: Grade ${scope.grade} ${scope.subject} Unit ${scope.unitNumber}.`
    );
  }

  const refExamples = match.archiveExamples.slice(0, 2);
  if (refExamples.length > 0) {
    ctxLines.push(
      'Real Past Exam Context: ' +
        refExamples
          .map(
            (q) =>
              `[${q.examYear}] ${q.subtopic ?? q.unitTitle}: ${q.correctOptionText} (${cleanExplanationSentence(q.explanation).slice(0, 140)})`
          )
          .join(' | ')
    );
  }

  if (ctxLines.length === 0) return userQuestion;

  return `${userQuestion}\n\n[Teacher Context — teach clearly with richer explanations, analogies, and real examples suitable for Ethiopian Grades 9–12. Match English or Amharic as asked, keep any exam question strictly in English, and do NOT output multiple-choice quizzes unless requested.\n${ctxLines.join('\n')}]`;
}
