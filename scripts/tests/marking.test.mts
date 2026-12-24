// Marking proof: known-correct, known-wrong, boundary and malformed submissions for every objective type.
// Uses bare answer keys only (no learner content). Run: npx tsx scripts/tests/marking.test.mts   (--red plants a fault)
import { mark, normaliseChars } from "../../src/lib/hsk/marking";
import type { Answer } from "../../src/lib/hsk/types";

let fails = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fails++;
  console.log(`  [${ok ? "PASS" : "FAIL"}] ${name}${ok ? "" : ` (got ${JSON.stringify(got)}, want ${JSON.stringify(want)})`}`);
};

const mcq: Answer = { type: "MCQ_SINGLE", correctIndex: 2 };
const tf: Answer = { type: "TRUE_FALSE", correctIndex: 0 };
const ord: Answer = { type: "ORDERING", order: [2, 0, 1] };
const fill: Answer = { type: "CHAR_FILL", accepted: ["很"] };
const match: Answer = { type: "MATCHING", pairs: [[0, 1], [1, 0], [2, 2]] };

const run = (m: typeof mark) => {
  eq("MCQ correct", m(mcq, 2), { points: 1, maxPoints: 1, correct: true });
  eq("MCQ wrong", m(mcq, 1), { points: 0, maxPoints: 1, correct: false });
  eq("MCQ boundary: index past the options", m(mcq, 9), { points: 0, maxPoints: 1, correct: false });
  eq("MCQ malformed: string '2' is not 2", m(mcq, "2"), { points: 0, maxPoints: 1, correct: false });
  eq("MCQ malformed: 2.0000001", m(mcq, 2.0000001), { points: 0, maxPoints: 1, correct: false });
  eq("MCQ malformed: null", m(mcq, null), { points: 0, maxPoints: 1, correct: false });
  eq("TRUE_FALSE correct", m(tf, 0), { points: 1, maxPoints: 1, correct: true });
  eq("TRUE_FALSE wrong", m(tf, 1), { points: 0, maxPoints: 1, correct: false });
  eq("ORDERING correct", m(ord, [2, 0, 1]), { points: 1, maxPoints: 1, correct: true });
  eq("ORDERING wrong", m(ord, [0, 1, 2]), { points: 0, maxPoints: 1, correct: false });
  eq("ORDERING boundary: one chunk short", m(ord, [2, 0]), { points: 0, maxPoints: 1, correct: false });
  eq("ORDERING malformed: strings", m(ord, ["2", "0", "1"]), { points: 0, maxPoints: 1, correct: false });
  eq("CHAR_FILL correct", m(fill, "很"), { points: 1, maxPoints: 1, correct: true });
  eq("CHAR_FILL correct with spaces and a full stop", m(fill, " 很。"), { points: 1, maxPoints: 1, correct: true });
  eq("CHAR_FILL wrong character", m(fill, "狠"), { points: 0, maxPoints: 1, correct: false });
  eq("CHAR_FILL pinyin is not the character", m(fill, "hěn"), { points: 0, maxPoints: 1, correct: false });
  eq("CHAR_FILL boundary: empty", m(fill, ""), { points: 0, maxPoints: 1, correct: false });
  eq("CHAR_FILL boundary: punctuation only", m(fill, "。"), { points: 0, maxPoints: 1, correct: false });
  eq("CHAR_FILL malformed: array", m(fill, ["很"]), { points: 0, maxPoints: 1, correct: false });
  eq("MATCHING all correct", m(match, [[0, 1], [1, 0], [2, 2]]), { points: 3, maxPoints: 3, correct: true });
  eq("MATCHING one wrong", m(match, [[0, 1], [1, 2], [2, 0]]), { points: 1, maxPoints: 3, correct: false });
  eq("MATCHING boundary: a left answered twice counts once", m(match, [[0, 1], [0, 1], [0, 1]]), { points: 1, maxPoints: 3, correct: false });
  eq("MATCHING malformed: object", m(match, { 0: 1 }), { points: 0, maxPoints: 3, correct: false });
  eq("normalise keeps different characters different", normaliseChars("太") === normaliseChars("大"), false);
};

if (process.argv.includes("--red")) {
  // planted fault: a marker that accepts any number for MCQ must be caught
  const broken: typeof mark = (a, r) => (a.type === "MCQ_SINGLE" && typeof r === "number" ? { points: 1, maxPoints: 1, correct: true } : mark(a, r));
  run(broken);
  console.log(fails ? `\nMARKING --red: planted fault caught (${fails} failing checks)` : "\nMARKING --red: BLIND, the planted fault passed");
  process.exit(fails ? 0 : 1);
}
run(mark);
console.log(fails ? `\nMARKING TEST FAIL (${fails})` : "\nMARKING TEST PASS");
process.exit(fails ? 1 : 0);
