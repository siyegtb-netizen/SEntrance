import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface ArchiveQuestion {
  subject: 'History' | 'Geography' | 'Economics' | 'English' | 'SAT';
  examYear: string;
  examRound: string;
  grade: number | null;
  unitNumber: number | null;
  unitTitle: string;
  subtopic: string;
  originalQuestionNumber: string;
  question: string;
  options: { A: string; B: string; C: string; D: string };
  correctOption: string;
  explanation: string;
  titleBlob: string;
  bodyBlob: string;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'are', 'was', 'were', 'with', 'from', 'that', 'this',
  'what', 'which', 'how', 'why', 'who', 'when', 'where', 'give', 'tell', 'show',
  'explain', 'about', 'into', 'exam', 'entrance', 'esslce', 'euee', 'question',
  'questions', 'social', 'science', 'stream', 'grade', 'unit', 'year', 'round',
  'predict', 'predicted', 'prediction', '2016', '2017', '2018', '2019', 'ec',
  'topic', 'detail', 'master', 'please', 'can', 'you', 'will', 'asked', 'ask',
  'does', 'have', 'has', 'had', 'not', 'but', 'all', 'any', 'one', 'two', 'three',
]);

const AMHARIC_TOPIC_BRIDGE: Array<[RegExp, string[]]> = [
  [/ታሪክ|history/i, ['history']],
  [/አድዋ/i, ['adwa', 'menelik', 'italy', 'wuchale']],
  [/ቴዎድሮስ/i, ['tewodros']],
  [/ዮሐንስ|ዮሃንስ/i, ['yohannes', 'hewitt']],
  [/ምኒልክ/i, ['menelik', 'adwa']],
  [/ኃይለ\s*ሥላሴ|ኃይለ\s*ስላሴ/i, ['haile', 'selassie', '1974']],
  [/ደርግ/i, ['derg', '1974', 'revolution']],
  [/አክሱም/i, ['aksum', 'axum']],
  [/ዛግዌ/i, ['zagwe', 'lalibela']],
  [/ዘመነ\s*መሳፍንት/i, ['zemene', 'mesafint']],
  [/ኦሮሞ|ገዳ/i, ['oromo', 'gadaa']],
  [/ህገ\s*መንግስት|ፌዴራሊዝም/i, ['constitution', 'federalism', '1995']],
  [/ቅኝ\s*ግዛት|በርሊን/i, ['colonial', 'berlin', 'scramble']],
  [/ዓለም\s*ጦርነት/i, ['world war', 'wwi', 'wwii']],
  [/ቀዝቃዛው\s*ጦርነት/i, ['cold war', 'soviet', 'ussr']],
  [/ኢኮኖሚክስ|ምጣኔ/i, ['economics', 'economic']],
  [/ታክስ|ግብር/i, ['tax', 'taxation', 'vat', 'fiscal']],
  [/ፊስካል|በጀት/i, ['fiscal', 'budget', 'government', 'spending']],
  [/ሞኒተሪ|ገንዘብ|ባንክ/i, ['monetary', 'money', 'bank', 'nbe']],
  [/ግሽበት|ዋጋ/i, ['inflation', 'cpi', 'price', 'deflator']],
  [/ድህነት|እኩልነት/i, ['poverty', 'inequality', 'gini', 'lorenz']],
  [/ፍላጎት|አቅርቦት/i, ['demand', 'supply', 'elasticity', 'equilibrium']],
  [/ጥቅም|ዩቲሊቲ/i, ['utility', 'marginal', 'indifference']],
  [/ገበያ|ውድድር|ሞኖፖሊ/i, ['market', 'monopoly', 'competition', 'failure']],
  [/ጂዲፒ|ብሔራዊ\s*ገቢ/i, ['gdp', 'gnp', 'national', 'income']],
  [/ጂኦግራፊ|መልክዓ\s*ምድር/i, ['geography']],
  [/አየር\s*ንብረት|ዝናብ/i, ['climate', 'rainfall', 'itcz', 'agro-ecological', 'greenhouse']],
  [/ናይል|አባይ|ወንዝ/i, ['nile', 'river', 'drainage', 'basin', 'transboundary']],
  [/ህዝብ|ስነ\s*ህዝብ/i, ['population', 'demographic', 'fertility', 'migration']],
  [/ቴክቶኒክ|ስምጥ\s*ሸለቆ|እሳተ\s*ገሞራ/i, ['plate', 'tectonics', 'rift', 'valley', 'volcanism', 'faulting']],
  [/ካርታ|ጂአይኤስ/i, ['map', 'contour', 'bearing', 'gis', 'remote', 'sensing']],
  [/እንግሊዝኛ|ሰዋስው/i, ['english', 'grammar', 'tense', 'conditional']],
  [/ሳት|ሎጂክ/i, ['sat', 'analogy', 'reasoning', 'quantitative']],
];

interface RawEsslceItem {
  subject?: string;
  grade?: number;
  unitNumber?: number;
  unitTitle?: string;
  examYear?: string;
  examRound?: string;
  subtopic?: string;
  question?: string;
  options?: { A?: string; B?: string; C?: string; D?: string };
  correctOption?: string;
  explanation?: string;
  source?: { originalQuestionNumber?: string };
}

interface RawEngSatItem {
  subject?: string;
  examYear?: string;
  examCategory?: string;
  subtopic?: string;
  question?: string;
  options?: { A?: string; B?: string; C?: string; D?: string };
  correctOption?: string;
  explanation?: string;
  source?: { originalQuestionNumber?: string };
}

let cachedArchive: ArchiveQuestion[] | null = null;
let cachedTrendSummary: string | null = null;

function safeReadJsonArray<T>(relPath: string): T[] {
  try {
    const fullPath = path.resolve(__dirname, relPath);
    if (!fs.existsSync(fullPath)) return [];
    const raw = fs.readFileSync(fullPath, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function buildArchive(): ArchiveQuestion[] {
  if (cachedArchive) return cachedArchive;

  const list: ArchiveQuestion[] = [];

  const esslceRaw = safeReadJsonArray<RawEsslceItem>('src/data/esslce-2016-2018.json');
  for (const r of esslceRaw) {
    if (
      r.subject !== 'History' &&
      r.subject !== 'Geography' &&
      r.subject !== 'Economics'
    ) {
      continue;
    }
    const qText = String(r.question ?? '').trim();
    if (!qText) continue;
    const unitTitle = String(r.unitTitle ?? '').trim();
    const subtopic = String(r.subtopic ?? '').trim();
    const optA = String(r.options?.A ?? '');
    const optB = String(r.options?.B ?? '');
    const optC = String(r.options?.C ?? '');
    const optD = String(r.options?.D ?? '');
    const explanation = String(r.explanation ?? '').trim();

    list.push({
      subject: r.subject,
      examYear: String(r.examYear ?? '').trim() || '2018 E.C.',
      examRound: String(r.examRound ?? '').trim() || 'Social Science Entrance Exam',
      grade: typeof r.grade === 'number' ? r.grade : null,
      unitNumber: typeof r.unitNumber === 'number' ? r.unitNumber : null,
      unitTitle,
      subtopic,
      originalQuestionNumber: String(r.source?.originalQuestionNumber ?? '?'),
      question: qText,
      options: { A: optA, B: optB, C: optC, D: optD },
      correctOption: String(r.correctOption ?? 'A'),
      explanation,
      titleBlob: `${r.subject} grade ${r.grade ?? ''} unit ${r.unitNumber ?? ''} ${unitTitle} ${subtopic}`.toLowerCase(),
      bodyBlob: `${qText} ${optA} ${optB} ${optC} ${optD} ${explanation}`.toLowerCase(),
    });
  }

  const engSatRaw = safeReadJsonArray<RawEngSatItem>('src/data/english-sat-exams.json');
  for (const r of engSatRaw) {
    if (r.subject !== 'English' && r.subject !== 'SAT') continue;
    const qText = String(r.question ?? '').trim();
    if (!qText) continue;
    const unitTitle = String(r.examCategory ?? '').trim();
    const subtopic = String(r.subtopic ?? '').trim();
    const optA = String(r.options?.A ?? '');
    const optB = String(r.options?.B ?? '');
    const optC = String(r.options?.C ?? '');
    const optD = String(r.options?.D ?? '');
    const explanation = String(r.explanation ?? '').trim();

    list.push({
      subject: r.subject,
      examYear: String(r.examYear ?? '').trim() || '2018 E.C.',
      examRound: unitTitle || `${r.subject} Entrance Exam`,
      grade: null,
      unitNumber: null,
      unitTitle,
      subtopic,
      originalQuestionNumber: String(r.source?.originalQuestionNumber ?? '?'),
      question: qText,
      options: { A: optA, B: optB, C: optC, D: optD },
      correctOption: String(r.correctOption ?? 'A'),
      explanation,
      titleBlob: `${r.subject} ${unitTitle} ${subtopic}`.toLowerCase(),
      bodyBlob: `${qText} ${optA} ${optB} ${optC} ${optD} ${explanation}`.toLowerCase(),
    });
  }

  cachedArchive = list;
  return list;
}

export function getArchiveTrendBlueprint(): string {
  if (cachedTrendSummary) return cachedTrendSummary;
  const archive = buildArchive();
  if (archive.length === 0) return '';

  const counts: Record<string, Record<string, number>> = {};
  for (const q of archive) {
    if (!counts[q.subject]) counts[q.subject] = {};
    counts[q.subject][q.examYear] = (counts[q.subject][q.examYear] || 0) + 1;
  }

  cachedTrendSummary = [
    `VERIFIED ESSLCE 2016–2018 E.C. ARCHIVE (${archive.length} REAL QUESTIONS LOADED):`,
    `- History (${(counts.History?.['2016 E.C.'] ?? 0)} in 2016, ${(counts.History?.['2017 E.C.'] ?? 0)} in 2017, ${(counts.History?.['2018 E.C.'] ?? 0)} in 2018): 2016 tested EXCEPT/NOT stems & G11 Unit 5 + G12 Unit 3 heavily; 2017 shifted sharply to G12 (especially Unit 6 1941–1991 & Unit 3); 2018 balanced G9 + G12 with comparative/analytical stems.`,
    `- Geography (${(counts.Geography?.['2016 E.C.'] ?? 0)} in 2016, ${(counts.Geography?.['2017 E.C.'] ?? 0)} in 2017, ${(counts.Geography?.['2018 E.C.'] ?? 0)} in 2018): G12 Plate Tectonics (U1), Climate Change (U2), & Sustainability (U6) dominate all 3 years, with G11 doubling in 2018 and rising GIS/data/policy scenarios.`,
    `- Economics (${(counts.Economics?.['2016 E.C.'] ?? 0)} in 2016, ${(counts.Economics?.['2017 E.C.'] ?? 0)} in 2017, ${(counts.Economics?.['2018 E.C.'] ?? 0)} in 2018): 2017 heavily tested G12 Units 2,3,5,6,7,8; 2018 surged scenario/calculation items (38+) across G10-G12, especially G12 U1 Macro & U4 Policy Instruments.`,
    `- English (${(counts.English?.['2016 E.C.'] ?? 0)}/${(counts.English?.['2017 E.C.'] ?? 0)}/${(counts.English?.['2018 E.C.'] ?? 0)}) & SAT (${(counts.SAT?.['2016 E.C.'] ?? 0)}/${(counts.SAT?.['2017 E.C.'] ?? 0)}/${(counts.SAT?.['2018 E.C.'] ?? 0)}): Grammar, Communicative intent, Reading inference, Analogies, Analytical & Quantitative reasoning.`,
  ].join('\n');

  return cachedTrendSummary;
}

function extractSearchTerms(query: string): string[] {
  const terms = new Set<string>();
  const lower = query.toLowerCase();

  for (const [pattern, mapped] of AMHARIC_TOPIC_BRIDGE) {
    if (pattern.test(query)) {
      for (const word of mapped) terms.add(word);
    }
  }

  const tokens = lower.match(/[a-z0-9]{2,}/g) ?? [];
  for (const t of tokens) {
    if (!STOP_WORDS.has(t)) {
      terms.add(t);
    }
  }

  return Array.from(terms).slice(0, 18);
}

function inferAllowedSubjects(
  query: string,
  focusSubject?: string
): Set<ArchiveQuestion['subject']> | null {
  if (focusSubject === 'History') return new Set(['History']);
  if (focusSubject === 'Geography') return new Set(['Geography']);
  if (focusSubject === 'Economics') return new Set(['Economics']);
  if (focusSubject === 'English & SAT') return new Set(['English', 'SAT']);

  const lower = query.toLowerCase();
  const detected = new Set<ArchiveQuestion['subject']>();
  if (/\bhistory\b|ታሪክ|adwa|tewodros|menelik|aksum|zagwe|derg|zemene|fascist/i.test(lower)) {
    detected.add('History');
  }
  if (/\bgeography\b|ጂኦግራፊ|climate|tectonic|rift valley|nile|itcz|gis|contour|population/i.test(lower)) {
    detected.add('Geography');
  }
  if (/\beconomics\b|ኢኮኖሚክስ|fiscal|monetary|inflation|gdp|gnp|elasticity|utility|tax|adli|gini/i.test(lower)) {
    detected.add('Economics');
  }
  if (/\benglish\b|grammar|communicative|tense|conditional|እንግሊዝኛ/i.test(lower)) {
    detected.add('English');
  }
  if (/\bsat\b|analogy|analogies|syllogism|antonym|synonym|ሳት/i.test(lower)) {
    detected.add('SAT');
  }

  return detected.size > 0 ? detected : null;
}

export function retrieveArchiveContextForPrompt(params: {
  query: string;
  focusSubject?: string;
  limit?: number;
}): string {
  const archive = buildArchive();
  if (archive.length === 0) return '';

  const limit = params.limit ?? 6;
  const query = params.query.trim();
  const allowedSubjects = inferAllowedSubjects(query, params.focusSubject);

  const requestedYears = new Set<string>();
  if (/\b2016\b/.test(query)) requestedYears.add('2016 E.C.');
  if (/\b2017\b/.test(query)) requestedYears.add('2017 E.C.');
  if (/\b2018\b/.test(query)) requestedYears.add('2018 E.C.');

  const gradeMatch = query.match(/\bgrade\s*(9|10|11|12)\b/i);
  const requestedGrade = gradeMatch ? Number(gradeMatch[1]) : null;
  const unitMatch = query.match(/\bunit\s*(\d{1,2})\b/i);
  const requestedUnit = unitMatch ? Number(unitMatch[1]) : null;

  const terms = extractSearchTerms(query);

  const scored: Array<{ item: ArchiveQuestion; score: number }> = [];

  for (const item of archive) {
    if (allowedSubjects && !allowedSubjects.has(item.subject)) continue;
    if (requestedYears.size > 0 && !requestedYears.has(item.examYear)) continue;

    let score = 0;
    if (requestedGrade !== null && item.grade === requestedGrade) score += 6;
    if (requestedUnit !== null && item.unitNumber === requestedUnit) score += 6;

    for (const term of terms) {
      if (item.titleBlob.includes(term)) {
        score += 5;
      } else if (item.bodyBlob.includes(term)) {
        score += 2;
      }
    }

    if (terms.length === 0 && (requestedGrade !== null || requestedUnit !== null || requestedYears.size > 0 || allowedSubjects)) {
      score += 1;
    }

    if (score > 0) {
      scored.push({ item, score });
    }
  }

  if (scored.length === 0) {
    return '';
  }

  scored.sort((a, b) => b.score - a.score);

  // Pick top matches while encouraging 2016, 2017, and 2018 E.C. year diversity
  const selected: ArchiveQuestion[] = [];
  const used = new Set<ArchiveQuestion>();
  const targetYears = ['2016 E.C.', '2017 E.C.', '2018 E.C.'];

  if (requestedYears.size !== 1) {
    for (const yr of targetYears) {
      const topForYear = scored.find(
        (entry) => entry.item.examYear === yr && !used.has(entry.item)
      );
      if (topForYear && selected.length < limit) {
        selected.push(topForYear.item);
        used.add(topForYear.item);
      }
    }
  }

  for (const entry of scored) {
    if (selected.length >= limit) break;
    if (!used.has(entry.item)) {
      selected.push(entry.item);
      used.add(entry.item);
    }
  }

  const lines = selected.map((q, idx) => {
    const loc =
      q.grade !== null && q.unitNumber !== null
        ? `Grade ${q.grade} Unit ${q.unitNumber} (${q.unitTitle})`
        : q.unitTitle || q.subject;
    const shortExpl =
      q.explanation.length > 220
        ? `${q.explanation.slice(0, 217)}...`
        : q.explanation;

    return [
      `[${idx + 1}] ${q.examYear} | ${q.examRound} | ${q.subject} | ${loc} | Q#${q.originalQuestionNumber}${q.subtopic ? ` | Topic: ${q.subtopic}` : ''}`,
      `Q: ${q.question}`,
      `A) ${q.options.A} | B) ${q.options.B} | C) ${q.options.C} | D) ${q.options.D}`,
      `Ans: ${q.correctOption} — ${shortExpl}`,
    ].join('\n');
  });

  return [
    `MATCHED REAL ESSLCE ARCHIVE QUESTIONS (Use these exact questions & cite their exact Year, Round, Grade/Unit & Q# when relevant):`,
    ...lines,
  ].join('\n\n');
}

export function getUnitArchiveSamplesForPrediction(params: {
  subject: string;
  grade: number;
  unitNumber: number;
  unitTitle: string;
  limit?: number;
}): {
  yearCounts: Record<string, number>;
  sampleBlock: string;
} {
  const archive = buildArchive();
  const limit = params.limit ?? 8;

  const exactMatches = archive.filter(
    (q) =>
      q.subject === params.subject &&
      q.grade === params.grade &&
      q.unitNumber === params.unitNumber
  );

  const yearCounts: Record<string, number> = {
    '2016 E.C.': 0,
    '2017 E.C.': 0,
    '2018 E.C.': 0,
  };
  for (const q of exactMatches) {
    yearCounts[q.examYear] = (yearCounts[q.examYear] || 0) + 1;
  }

  // Fallback to same subject + grade if exact unit has fewer than 3 archived items
  const pool =
    exactMatches.length >= 3
      ? exactMatches
      : [
          ...exactMatches,
          ...archive.filter(
            (q) =>
              q.subject === params.subject &&
              q.grade === params.grade &&
              q.unitNumber !== params.unitNumber
          ),
        ];

  const picked: ArchiveQuestion[] = [];
  const seen = new Set<ArchiveQuestion>();
  for (const yr of ['2018 E.C.', '2017 E.C.', '2016 E.C.']) {
    const forYear = pool.filter((q) => q.examYear === yr && !seen.has(q));
    for (const q of forYear.slice(0, 3)) {
      if (picked.length < limit) {
        picked.push(q);
        seen.add(q);
      }
    }
  }
  for (const q of pool) {
    if (picked.length >= limit) break;
    if (!seen.has(q)) {
      picked.push(q);
      seen.add(q);
    }
  }

  if (picked.length === 0) {
    return { yearCounts, sampleBlock: '' };
  }

  const lines = picked.map((q, idx) =>
    [
      `[${idx + 1}] ${q.examYear} | Grade ${q.grade} Unit ${q.unitNumber} | Q#${q.originalQuestionNumber}`,
      `Q: ${q.question}`,
      `A) ${q.options.A} | B) ${q.options.B} | C) ${q.options.C} | D) ${q.options.D} (Ans: ${q.correctOption})`,
    ].join('\n')
  );

  return {
    yearCounts,
    sampleBlock: lines.join('\n\n'),
  };
}

