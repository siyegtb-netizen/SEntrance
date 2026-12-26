import fs from 'node:fs';
import path from 'node:path';

const filePath = path.resolve('src/data/esslce-2016-2018.json');
const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));

const units: Record<string, number> = {};
let missingSourceCount = 0;
let invalidQNumCount = 0;
let invalidRoundCount = 0;
let aiPatternCount = 0;
let answerMismatchCount = 0;

for (const q of data) {
  if (!['History', 'Geography', 'Economics'].includes(q.subject)) continue;
  const key = `${q.subject} | Grade ${q.grade} Unit ${q.unitNumber}`;
  units[key] = (units[key] || 0) + 1;

  if (/-g\d+u\d+-/i.test(q.bankId || '')) {
    aiPatternCount++;
  }

  if (!q.source || !q.source.examYear || !q.source.examRound || !q.source.originalQuestionNumber) {
    missingSourceCount++;
  } else {
    const num = Number.parseInt(String(q.source.originalQuestionNumber), 10);
    if (!Number.isFinite(num) || num < 1 || num > 100) {
      invalidQNumCount++;
    }
    if (/natural\s*science|^round\s*\d+$/i.test(q.source.examRound) || /natural\s*science|^round\s*\d+$/i.test(q.examRound || '')) {
      invalidRoundCount++;
    }
  }

  if (!q.options || q.options[q.correctOption] !== q.correctOptionText) {
    answerMismatchCount++;
  }
}

const over50 = Object.entries(units).filter(([, c]) => c > 50);

console.log(`Total authentic questions: ${data.length}`);
console.log(`Populated units: ${Object.keys(units).length}`);
console.log(`Units > 50 questions: ${over50.length}`);
console.log(`AI-generated bankId pattern count: ${aiPatternCount}`);
console.log(`Questions missing source metadata: ${missingSourceCount}`);
console.log(`Questions with Q# outside 1-100: ${invalidQNumCount}`);
console.log(`Questions with invalid round/stream labels: ${invalidRoundCount}`);
console.log(`Questions with answer mismatch: ${answerMismatchCount}`);

if (over50.length || aiPatternCount || missingSourceCount || invalidQNumCount || invalidRoundCount || answerMismatchCount) {
  process.exitCode = 1;
}
