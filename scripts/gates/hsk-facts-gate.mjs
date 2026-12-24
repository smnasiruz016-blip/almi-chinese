// HSK FACTS gate. Exam numbers may come from ONE place, src/lib/hsk/facts.ts, whose every source is CTI's own site. RED when:
//   1. a source address in facts.ts is not https://www.chinesetest.cn/…;
//   2. facts.ts loses a confirmed figure (the frozen checks below are the CTI numbers read on 21 Dec 2026);
//   3. facts.ts gains a pass mark for HSK 5 or HSK 6 (CTI's pages state none), or word counts beyond level 1 (not confirmed);
//   4. any page or component states an exam number in its own words (e.g. "40 questions", "pass mark of 180", "2,000 words")
//      instead of reading it from facts.ts.
// Run: node scripts/gates/hsk-facts-gate.mjs [--red]
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const FACTS = "src/lib/hsk/facts.ts";
const fails = [];
const ok = (c, n) => { if (!c) fails.push(n); return c; };

// What CTI's pages said on 21 Dec 2026 (totals, minutes, max, pass). A changed number here needs a new reading of CTI.
const FROZEN = [
  ["HSK1", 40, '"35"', 200, 120], ["HSK2", 60, '"55"', 300, 180], ["HSK3", 70, '"78"', 300, 180], ["HSK4", 70, '"80"', 300, 180],
  ["HSK5", 72, '"105"', 300, null], ["HSK6", 82, '"120"', 300, null], ["HSK7_9", 91, '"about 200"', null, null],
];

function checkFacts(src) {
  const urls = [...src.matchAll(/https?:\/\/[^\s"'`]+/g)].map((m) => m[0]);
  ok(urls.length > 0, "facts.ts names its sources");
  for (const u of urls) ok(/^https:\/\/www\.chinesetest\.cn\//.test(u), `source is CTI's own site: ${u}`);
  for (const [lv, items, mins, max, pass] of FROZEN) {
    const block = (new RegExp(`\\n  ${lv}: \\{([\\s\\S]*?)\\n  \\},`).exec(src) ?? [])[1] ?? "";
    ok(block.includes(`totalItems: ${items}`), `${lv}: ${items} questions (CTI)`);
    ok(block.includes(`totalMinutes: ${mins}`), `${lv}: ${mins} minutes (CTI)`);
    if (max) ok(block.includes(`maxScore: ${max}`), `${lv}: maximum ${max} (CTI)`);
    const head = block.split("papers:")[0];
    if (pass) ok(head.includes(`passMark: ${pass}`), `${lv}: pass mark ${pass} (CTI)`);
    else ok(!/passMark:/.test(head), `${lv}: no pass mark shown (CTI states none)`);
  }
  const vocab = (/VOCAB_CONFIRMED[^=]*=\s*\{([\s\S]*?)\n\};/.exec(src) ?? [])[1] ?? "";
  ok(/HSK1: \{ words: 300,/.test(vocab) && !/HSK[2-7]/.test(vocab), "word counts: only HSK 1 = 300 (the only one confirmed)");
}

const NUMBER_CLAIM = /(?<![-\w])\d[\d,]*\s+(questions?|items|minutes|words|characters|grammar points)\b|\bpass(ing)?\s+mark\s+(of\s+)?\d|\b\d{3}\s+points\b/i;
const walk = (d) => readdirSync(d).flatMap((n) => { const f = join(d, n); return statSync(f).isDirectory() ? walk(f) : /\.(tsx|ts)$/.test(n) ? [f] : []; });
const stripComments = (t) => t.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

function checkPages(files) {
  for (const [p, t] of files) {
    if (p === FACTS) continue;
    stripComments(t).split(/\r?\n/).forEach((l, i) => { if (NUMBER_CLAIM.test(l) && !/password|at least \d+ characters/i.test(l)) ok(false, `${p}:${i + 1} states an exam number itself: ${l.trim().slice(0, 90)}`); });
  }
}

const pageFiles = [...walk(join(ROOT, "src/app")), ...walk(join(ROOT, "src/components"))].map((f) => [relative(ROOT, f).replace(/\\/g, "/"), readFileSync(f, "utf8")]);
const factsSrc = readFileSync(FACTS, "utf8");
const run = (facts, pages) => { fails.length = 0; checkFacts(facts); checkPages(pages); return fails.length; };

if (process.argv.includes("--red")) {
  if (run(factsSrc, pageFiles)) { console.log(fails.join("\n") + "\nclean tree is RED; a planted fault proves nothing"); process.exit(1); }
  const plants = [
    ["facts: a Wikipedia source", factsSrc.replace("https://www.chinesetest.cn/hsk\"", "https://en.wikipedia.org/wiki/HSK\""), pageFiles],
    ["facts: HSK 6 gets a pass mark", factsSrc.replace("HSK6: {\n    totalItems: 82,", "HSK6: {\n    passMark: 180, totalItems: 82,"), pageFiles],
    ["facts: HSK 4 loses its real total", factsSrc.replace("totalItems: 70, totalMinutes: \"80\"", "totalItems: 75, totalMinutes: \"80\""), pageFiles],
    ["facts: an unconfirmed HSK 2 word count", factsSrc.replace("HSK1: { words: 300, source: SRC.syllabus },", "HSK1: { words: 300, source: SRC.syllabus },\n  HSK2: { words: 500, source: SRC.syllabus },"), pageFiles],
    ["page: a hand-written number", factsSrc, pageFiles.map(([p, t]) => [p, p === "src/app/page.tsx" ? t + '\nconst X = "HSK 4 has 2,000 words";\n' : t])],
    ["page: a hand-written pass mark", factsSrc, pageFiles.map(([p, t]) => [p, p === "src/app/hsk-3-0/page.tsx" ? t + '\nconst X = "a pass mark of 180";\n' : t])],
  ];
  let blind = 0;
  for (const [name, f, p] of plants) {
    if (f === factsSrc && p === pageFiles) { console.log(`  planted fault did not apply: ${name}`); blind++; continue; }
    if (!run(f, p)) { console.log(`  BLIND: ${name}`); blind++; }
  }
  console.log(blind ? `\nHSK FACTS --red: ${blind} planted fault(s) NOT caught` : `\nHSK FACTS --red: all ${plants.length} planted faults caught`);
  process.exit(blind ? 1 : 0);
}
run(factsSrc, pageFiles);
for (const f of fails) console.log(`  [FAIL] ${f}`);
console.log(fails.length ? `\nHSK FACTS GATE FAIL (${fails.length})` : "\nHSK FACTS GATE PASS");
process.exit(fails.length ? 1 : 0);
