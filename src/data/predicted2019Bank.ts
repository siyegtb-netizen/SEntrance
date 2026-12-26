import economicsRaw from './predicted-2019-economics.json';
import geographyRaw from './predicted-2019-geography.json';
import historyRaw from './predicted-2019-history.json';
import type {
  EsslceGrade,
  EsslceSubject,
  OptionKey,
  PredictedExamQuestion,
  PredictedUnitMeta,
} from '../types/quiz';

interface CompactPredictedItem {
  id: string;
  s: EsslceSubject;
  g: EsslceGrade;
  u: number;
  ut: string;
  q: string;
  o: Record<OptionKey, string>;
  c: OptionKey;
  e: string;
  sub: string;
  tb: string;
}

interface CompactPredictedSubjectBundle {
  subject: EsslceSubject;
  generatedAt: number;
  meta: Record<string, string>;
  questions: CompactPredictedItem[];
}

function hydrateBundle(
  bundle: CompactPredictedSubjectBundle,
  startNumericId: number
): {
  questions: PredictedExamQuestion[];
  meta: Record<string, PredictedUnitMeta>;
} {
  const updatedAt = bundle?.generatedAt || 1765860000000;
  const meta: Record<string, PredictedUnitMeta> = {};
  if (bundle?.meta) {
    for (const [unitKey, trendSummary] of Object.entries(bundle.meta)) {
      if (typeof trendSummary === 'string' && trendSummary.trim()) {
        meta[unitKey] = {
          unitKey,
          trendSummary: trendSummary.trim(),
          updatedAt,
        };
      }
    }
  }

  const unitCounters = new Map<string, number>();
  const questions: PredictedExamQuestion[] = (bundle?.questions ?? []).map(
    (item, idx) => {
      const unitKey = `${item.s}::${item.g}::${item.u}`;
      const numInUnit = (unitCounters.get(unitKey) ?? 0) + 1;
      unitCounters.set(unitKey, numInUnit);

      return {
        id: startNumericId + idx,
        predictId: item.id,
        subject: item.s,
        grade: item.g,
        unitNumber: item.u,
        unitTitle: item.ut,
        question: item.q,
        options: item.o,
        correctOption: item.c,
        correctOptionText: item.o[item.c] ?? item.o.A,
        answerKeyReference: `2019 E.C. Prediction (${item.s} G${item.g} U${item.u} #${numInUnit}) -> ${item.c}`,
        explanation: item.e,
        subtopic: item.sub || item.ut,
        trendBasis: item.tb || '2014–2018 E.C. Pattern Forecast',
        source: {
          examYear: '2019 E.C. Prediction',
          examRound: '2014–2018 Pattern Forecast',
          pageNumber: 'Offline Bank',
          originalQuestionNumber: String(numInUnit),
          sectionHeader: `${item.s} · Grade ${item.g} Unit ${item.u}`,
        },
        createdAt: updatedAt,
      };
    }
  );

  return { questions, meta };
}

const historyHydrated = hydrateBundle(
  historyRaw as CompactPredictedSubjectBundle,
  900001
);
const geographyHydrated = hydrateBundle(
  geographyRaw as CompactPredictedSubjectBundle,
  920001
);
const economicsHydrated = hydrateBundle(
  economicsRaw as CompactPredictedSubjectBundle,
  940001
);

export const BUILTIN_PREDICTED_2019: PredictedExamQuestion[] = [
  ...historyHydrated.questions,
  ...geographyHydrated.questions,
  ...economicsHydrated.questions,
];

export const BUILTIN_PREDICTED_2019_META: Record<string, PredictedUnitMeta> = {
  ...historyHydrated.meta,
  ...geographyHydrated.meta,
  ...economicsHydrated.meta,
};
