// BLIND RE-SOLVE, step 1: write the objective items WITHOUT keys, explanations or model answers, for a solver who has never seen
// the key (a different agent or person from the pack's author and verifier). The solver returns scripts/pack/blind-resolve.json:
//   { "packVersion": "<same>", "solver": "<who>", "solvedOn": "YYYY-MM-DD", "answers": { "<itemId>": <response> } }
// using the same response shapes the app posts (MCQ/TRUE_FALSE: option index; ORDERING: index array; CHAR_FILL: string;
// MATCHING: [[left, right], …]). The content gate marks every answer against the key itself; any disagreement is RED.
//   npx tsx scripts/pack/blind-export.mts
import { readFileSync, writeFileSync } from "node:fs";
import { isObjective, type Bundle } from "../../src/lib/hsk/types";

const b = JSON.parse(readFileSync("src/data/hsk/bundle.json", "utf8")) as Bundle;
if (!b.packVersion) { console.log("no pack imported: nothing to export"); process.exit(0); }
const sheet = b.items.filter((i) => isObjective(i.taskType)).map((i) => {
  const { answer, explanation, modelAnswer, provenance, ...rest } = i;
  void answer; void explanation; void modelAnswer; void provenance;
  return { ...rest, heard: i.audio?.lines.map((l) => l.zh) ?? null };
});
writeFileSync("scripts/pack/blind-sheet.json", JSON.stringify({ packVersion: b.packVersion, items: sheet }, null, 1) + "\n");
console.log(`scripts/pack/blind-sheet.json: ${sheet.length} objective items, no keys`);
