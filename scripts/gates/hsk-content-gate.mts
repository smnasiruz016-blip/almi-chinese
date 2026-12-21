// CONTENT gate — reads the SERVED bundle (src/data/hsk/bundle.json), the thing production imports. RED when:
//   1. the bundle fails validateBundle (bad ids, wrong task type for a level, tone numbers, traditional characters, missing keys,
//      productive tasks without model answers, audio not rendered or not ear-checked …);
//   2. a page claims practice that is not in the bundle: a hand-written count ("500 exercises"), or a practice surface that no
//      longer shows COMING_LINE when its count is 0;
//   3. with a pack in: any (level, skill) that has items has fewer than 15 (the AlmiWorld floor); an audio file, image or stroke
//      file is missing from public/; the ear check (scripts/audio/ear-check.json) does not cover every sentence of every clip as
//      it is NOW written; or the blind re-solve (scripts/pack/blind-resolve.json) does not reach the key on every objective item.
// Run: npx tsx scripts/gates/hsk-content-gate.mts [--red]
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { validateBundle } from "../../src/lib/hsk/validate";
import { mark } from "../../src/lib/hsk/marking";
import { LEVELS } from "../../src/lib/hsk/levels";
import { isObjective, type Bundle, type HskItem } from "../../src/lib/hsk/types";

const ROOT = process.cwd();
const FLOOR = 15;
type EarCheck = { packVersion: string; clips: Record<string, { pass: boolean; lines: { zh: string; pass: boolean }[] }> };
type Blind = { packVersion: string; answers: Record<string, unknown> };
interface World {
  bundle: Bundle;
  pages: Record<string, string>;
  exists: (p: string) => boolean;
  ear: EarCheck | null;
  blind: Blind | null;
}

const readJson = <T,>(p: string): T | null => (existsSync(join(ROOT, p)) ? (JSON.parse(readFileSync(join(ROOT, p), "utf8")) as T) : null);
const walk = (d: string): string[] => readdirSync(d).flatMap((n) => { const f = join(d, n); return statSync(f).isDirectory() ? walk(f) : /\.tsx?$/.test(n) ? [f] : []; });

export function check(w: World): string[] {
  const errs: string[] = [...validateBundle(w.bundle)];
  const COUNT_CLAIM = /(?<![-\w$])\d[\d,]*\+?\s+(practice\s+)?(exercises|tasks|mocks|mock tests|lessons|recordings|audio clips|practice questions|flashcards)\b/i;
  for (const [p, t] of Object.entries(w.pages)) {
    t.split(/\r?\n/).forEach((l, i) => { if (!/^\s*(\/\/|\*)/.test(l) && COUNT_CLAIM.test(l)) errs.push(`${p}:${i + 1} claims a practice count in its own words: ${l.trim().slice(0, 80)}`); });
  }
  for (const p of ["src/app/page.tsx", "src/app/(app)/practice/page.tsx", "src/app/(app)/practice/[level]/page.tsx", "src/app/(app)/practice/[level]/[skill]/page.tsx"]) {
    if (!/\{COMING_LINE\}/.test(w.pages[p] ?? "")) errs.push(`${p}: does not show COMING_LINE when there is nothing to practise`);
  }
  const b = w.bundle;
  if (b.packVersion === null) return errs;

  for (const l of LEVELS) for (const s of l.skills) {
    const n = b.items.filter((i) => i.level === l.level && i.skill === s).length;
    if (n > 0 && n < FLOOR) errs.push(`${l.name} ${s}: ${n} items, the floor is ${FLOOR}`);
  }
  for (const [id, a] of Object.entries(b.audio)) if (!w.exists(`public/hsk/audio/${a.file}`)) errs.push(`audio ${id}: public/hsk/audio/${a.file} missing`);
  for (const it of b.items) if (it.image && !w.exists(`public/hsk/img/${it.image.file}`)) errs.push(`${it.id}: image ${it.image.file} missing`);
  for (const [lv, chars] of Object.entries(b.characters)) for (const c of chars ?? []) if (!w.exists(`public/hsk/strokes/${c.char}.json`)) errs.push(`${lv}: stroke data for ${c.char} missing`);
  if (Object.keys(b.characters).length && !w.exists("public/hsk/strokes/ARPHICPL.TXT")) errs.push("stroke data licence (ARPHICPL.TXT) not shipped with the data");

  // ear check: every sentence of every clip, as the script is written NOW
  if (!w.ear || w.ear.packVersion !== b.packVersion) errs.push(`ear check missing or for another pack (${w.ear?.packVersion ?? "none"})`);
  else for (const it of b.items) if (it.audio) {
    const c = w.ear.clips[it.audio.id];
    if (!c || !c.pass) { errs.push(`${it.id}: clip ${it.audio.id} has no passing ear check`); continue; }
    const now = it.audio.lines.map((x) => x.zh), heard = c.lines.map((x) => x.zh);
    if (now.length !== heard.length || now.some((z, k) => z !== heard[k]) || c.lines.some((x) => !x.pass)) errs.push(`${it.id}: ear check is for a different script, or a sentence failed`);
  }
  // blind re-solve: solved without the key; the gate itself compares with the key
  const objective = b.items.filter((i): i is HskItem & { answer: NonNullable<HskItem["answer"]> } => isObjective(i.taskType) && !!i.answer);
  if (!w.blind || w.blind.packVersion !== b.packVersion) errs.push(`blind re-solve missing or for another pack (${w.blind?.packVersion ?? "none"})`);
  else {
    const missing = objective.filter((i) => !(i.id in w.blind!.answers));
    const wrong = objective.filter((i) => i.id in w.blind!.answers && !mark(i.answer, w.blind!.answers[i.id]).correct);
    if (missing.length) errs.push(`blind re-solve did not answer ${missing.length} objective item(s): ${missing.slice(0, 5).map((i) => i.id).join(", ")}`);
    if (wrong.length) errs.push(`blind re-solve disagrees with the key on ${wrong.length} item(s): ${wrong.slice(0, 10).map((i) => i.id).join(", ")}`);
  }
  return errs;
}

const pages = Object.fromEntries([...walk(join(ROOT, "src/app")), ...walk(join(ROOT, "src/components"))].map((f) => [relative(ROOT, f).replace(/\\/g, "/"), readFileSync(f, "utf8")]));
const world: World = {
  bundle: readJson<Bundle>("src/data/hsk/bundle.json")!,
  pages,
  exists: (p) => existsSync(join(ROOT, p)),
  ear: readJson<EarCheck>("scripts/audio/ear-check.json"),
  blind: readJson<Blind>("scripts/pack/blind-resolve.json"),
};

const coverage = () => {
  const b = world.bundle;
  console.log(`  pack: ${b.packVersion ?? "none (practice shows as coming)"} · ${b.items.length} items`);
  for (const l of LEVELS) console.log(`    ${l.name.padEnd(8)} ${l.skills.map((s) => `${s.toLowerCase()} ${b.items.filter((i) => i.level === l.level && i.skill === s).length}`).join(" · ")} · characters ${(b.characters[l.level] ?? []).length}`);
};

if (process.argv.includes("--red")) {
  const clean = check(world);
  if (clean.length) { console.log(clean.join("\n") + "\nclean tree is RED; a planted fault proves nothing"); process.exit(1); }
  const fx = JSON.parse(readFileSync(join(ROOT, "scripts/pack/fixtures/structural-item.json"), "utf8"));
  delete fx._note;
  const withPack = (items: HskItem[], extra: Partial<Bundle> = {}): Bundle => ({ packVersion: "fixture", importedAt: "2026-12-21", items, words: {}, characters: {}, audio: {}, ...extra });
  const fifteen = Array.from({ length: FLOOR }, (_, k) => ({ ...fx, id: `hsk1-listening-${String(k + 1).padStart(3, "0")}`, audio: { ...fx.audio, id: `fixture-${k + 1}` } }));
  const audio = Object.fromEntries(fifteen.map((i) => [i.audio.id, { file: `${i.audio.id}.mp3`, voices: ["F1"], seconds: 1, earCheck: "PASS" as const }]));
  const ear: EarCheck = { packVersion: "fixture", clips: Object.fromEntries(fifteen.map((i) => [i.audio.id, { pass: true, lines: [{ zh: "测试。", pass: true }] }])) };
  const blind: Blind = { packVersion: "fixture", answers: Object.fromEntries(fifteen.map((i) => [i.id, 0])) };
  const good: World = { ...world, bundle: withPack(fifteen, { audio }), exists: () => true, ear, blind };
  if (check(good).length) { console.log(check(good).join("\n") + "\nthe good fixture world is RED; fix the proof first"); process.exit(1); }
  const plants: [string, World][] = [
    ["items while packVersion is null", { ...world, bundle: { ...world.bundle, items: [fx] } }],
    ["a clip that was never rendered", { ...good, bundle: withPack(fifteen, { audio: {} }) }],
    ["a clip file missing from public/", { ...good, exists: (p) => !p.endsWith("fixture-3.mp3") }],
    ["pinyin with tone numbers", { ...good, bundle: withPack(fifteen.map((i, k) => (k ? i : { ...i, question: { zh: "测试", pinyin: "ce4shi4" } })), { audio }) }],
    ["a traditional character", { ...good, bundle: withPack(fifteen.map((i, k) => (k ? i : { ...i, question: { zh: "這個", pinyin: "zhège" } })), { audio }) }],
    ["a key that points past the options", { ...good, bundle: withPack(fifteen.map((i, k) => (k ? i : { ...i, answer: { type: "MCQ_SINGLE", correctIndex: 7 } })), { audio }) }],
    ["fewer than 15 items in a skill", { ...good, bundle: withPack(fifteen.slice(0, 14), { audio }) }],
    ["an ear check for an older script", { ...good, ear: { ...ear, clips: { ...ear.clips, "fixture-2": { pass: true, lines: [{ zh: "旧的句子。", pass: true }] } } } }],
    ["a sentence that failed the ear check", { ...good, ear: { ...ear, clips: { ...ear.clips, "fixture-2": { pass: true, lines: [{ zh: "测试。", pass: false }] } } } }],
    ["the blind solver disagrees with the key", { ...good, blind: { ...blind, answers: { ...blind.answers, "hsk1-listening-004": 2 } } }],
    ["a page claims practice in its own words", { ...world, pages: { ...pages, "src/app/page.tsx": pages["src/app/page.tsx"] + '\nconst X = "500 practice questions";\n' } }],
    ["the home page stops saying practice is coming", { ...world, pages: { ...pages, "src/app/page.tsx": pages["src/app/page.tsx"].split("{COMING_LINE}").join("{null}") } }],
  ];
  let blindRun = 0;
  for (const [name, w] of plants) if (!check(w).length) { console.log(`  BLIND: ${name}`); blindRun++; }
  console.log(blindRun ? `\nHSK CONTENT --red: ${blindRun} planted fault(s) NOT caught` : `\nHSK CONTENT --red: all ${plants.length} planted faults caught`);
  process.exit(blindRun ? 1 : 0);
}
const errs = check(world);
coverage();
for (const e of errs.slice(0, 60)) console.log(`  [FAIL] ${e}`);
console.log(errs.length ? `\nHSK CONTENT GATE FAIL (${errs.length})` : "\nHSK CONTENT GATE PASS");
process.exit(errs.length ? 1 : 0);
