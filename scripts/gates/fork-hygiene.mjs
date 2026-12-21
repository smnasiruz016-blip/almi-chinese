// FORK HYGIENE + HSK 2.0 gate. AlmiChinese was cut from AlmiSwiss, which was cut from the Nordic forks; every hop in this lineage
// once leaked the previous country's facts into customer copy. This gate fails on:
//   1. any ancestor noun (Swiss, fide, canton, SEM, Sweden, Norway, Denmark, Iceland … and the ancestors' product names);
//   2. any OLD-HSK claim presented as current: "HSKK" as a test name (CTI now says "HSK Speaking Test"), the old six-level word
//      counts (150 / 600 / 1,200 / 2,500 / 5,000 words as a level size; 300 is also HSK 3.0 level 1, so it is not banned), "HSK 1-6" as the whole exam, or "six levels"
//      on a line that does not say they were upgraded or old.
// Comments are skipped (they may explain what the gate prevents); URLs are skipped (CTI's own addresses contain /HSKK/).
// Scans src/, scripts/, prisma/, package.json, README.md. The AlmiWorld family kit (links to sibling products) is exempt.
// Run: node scripts/gates/fork-hygiene.mjs [--red]
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const ALLOW = new Set([
  "src/lib/almiworld-family.ts", // generated AlmiWorld family kit: names every sibling product
  "scripts/gates/fork-hygiene.mjs", // this file lists the banned words
]);
const ANCESTOR = /\b(Swiss|Switzerland|fide|cantons?|cantonal|naturalis(?:ation|e)|SEM|telc|Goethe|DELF|TCF|CELI|Sweden|Swedish|Norway|Norwegian|Denmark|Danish|Iceland|Icelandic|almi-?swiss|almi-?swedish|almi-?norwegian|almi-?danish|almi-?icelandic|almi-?goethe|almi-?celpip|AlmiSwiss|AlmiSwedish|AlmiNorwegian|AlmiDanish|AlmiIcelandic|AlmiGoethe|AlmiCELPIP)\b/;
const OLD_HSK = [
  [/\bHSKK\b/, '"HSKK": CTI now calls it the HSK Speaking Test'],
  [/\b(150|600|1,?200|2,?500|5,?000)\s+(new\s+)?words\b/i, "an old HSK 2.0 word count"],
  [/\bHSK\s*1\s*[-–]\s*6\b(?!\s*Speaking)/, '"HSK 1-6" as the exam (HSK 3.0 is 1 to 6 plus 7-9)'],
  [/^(?!.*\b(upgraded|old)\b).*\bsix(-|\s)levels?\b/i, '"six levels" as the current exam (allowed only with "upgraded" or "old")'],
];

const strip = (text) => text
  .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
  .replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1")
  .replace(/^\s*#.*$/gm, "")
  .replace(/https?:\/\/[^\s"'`)]+/g, "URL");

const walk = (d, out = []) => {
  if (!existsSync(d)) return out;
  for (const e of readdirSync(d)) {
    if (["node_modules", ".next", ".git"].includes(e)) continue;
    const f = join(d, e);
    if (statSync(f).isDirectory()) walk(f, out);
    else if (/\.(ts|tsx|js|mjs|mts|json|prisma|css|md|py)$/.test(e)) out.push(f);
  }
  return out;
};

export function scan(files) {
  const bad = [];
  for (const [rel, text] of files) {
    if (ALLOW.has(rel)) continue;
    strip(text).split(/\r?\n/).forEach((l, i) => {
      const a = ANCESTOR.exec(l);
      if (a) bad.push(`${rel}:${i + 1}: ancestor word "${a[0]}"`);
      for (const [re, why] of OLD_HSK) if (re.test(l)) bad.push(`${rel}:${i + 1}: ${why}`);
    });
  }
  return bad;
}

const targets = [...["src", "scripts", "prisma"].flatMap((d) => walk(join(ROOT, d))), ...["package.json", "README.md"].map((f) => join(ROOT, f)).filter(existsSync)];
const files = targets.map((f) => [relative(ROOT, f).replace(/\\/g, "/"), readFileSync(f, "utf8")]);

if (process.argv.includes("--red")) {
  const clean = scan(files);
  if (clean.length) { console.log("clean tree is RED; a planted fault proves nothing"); process.exit(1); }
  const plants = [
    ["src/app/page.tsx", 'const X = "Practise for your Swiss permit";'],
    ["src/app/page.tsx", 'const X = "Includes HSKK practice";'],
    ["src/app/page.tsx", 'const X = "HSK 6 means 5,000 words";'],
    ["src/app/page.tsx", 'const X = "All of HSK 1-6 covered";'],
    ["README.md", "The exam has six levels."],
  ];
  let blind = 0;
  for (const [f, line] of plants) {
    const copy = files.map(([p, t]) => [p, p === f ? `${t}\n${line}\n` : t]);
    if (!scan(copy).length) { console.log(`  BLIND: ${line}`); blind++; }
  }
  console.log(blind ? `\nFORK HYGIENE --red: ${blind} planted fault(s) NOT caught` : `\nFORK HYGIENE --red: all ${plants.length} planted faults caught`);
  process.exit(blind ? 1 : 0);
}
const bad = scan(files);
for (const b of bad.slice(0, 40)) console.log(`  ${b}`);
console.log(bad.length ? `\nFORK HYGIENE GATE FAIL (${bad.length})` : `\nFORK HYGIENE GATE PASS (${files.length} files)`);
process.exit(bad.length ? 1 : 0);
