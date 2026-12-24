// MORE LESSONS NEED NO CODE CHANGE. Makes a pack in a temporary folder = the served lessons + a DUMMY Unit 4 that uses declared grammar
// forms (杯, 上边), runs the REAL importer on it, and walks a learner through it. Then bad packs, each of which must be refused for its
// own reason. The dummy is made here, lives only in the temporary folder, and is deleted at the end: it is never content.
// Clips: the importer only accepts rendered and ear-checked ones, so the test writes empty stand-in files and "PASS" records in the
// temporary folder. Real sound is made by steps 2 and 3 of the importer. Run: npx tsx scripts/teach/unit4.test.mts
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LESSONS, clientLesson, TEACH } from "../../src/lib/teach/product";
import { isOpen, nextStep } from "../../src/teach/engine/path";
import { markExercise } from "../../src/teach/engine/mark";
import { validateTeach } from "../../src/teach/engine/validate";
import type { Explain, Lesson, TeachBundle } from "../../src/teach/engine/types";

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const T = mkdtempSync(join(tmpdir(), "teach-unit4-")), copy = <X,>(x: X): X => JSON.parse(JSON.stringify(x)), bad: string[] = [];
const need = (ok: unknown, m: string) => { if (!ok) bad.push(m); };
const e = (s: string): Explain => ({ en: `Dummy ${s}`, "ur-Latn": `Namoona ${s}`, ar: `نموذج ${s}` }), t = (text: string, reading: string) => ({ text, reading, gloss: e(text) });

/** A dummy lesson. Its words are all from the official Level 1 list, its forms are declared below. */
const unit4 = (): Any => {
  const L = "a1-04-dummy", ex = (k: number, more: object) => ({ id: `${L}-ex${k}`, tests: [k % 2 ? "g-dummy-cup" : "w-dummy-tea"], prompt: e(`exercise ${k}`), why: e(`reason ${k}`), ...more });
  const lines = [t("你喝茶吗？", "Nǐ hē chá ma?"), t("我喝一杯茶。", "Wǒ hē yì bēi chá."), t("水在哪儿？", "Shuǐ zài nǎr?"), t("水在上边。", "Shuǐ zài shàngbian.")];
  return {
    id: L, level: "A1", order: 4, title: e("Unit 4"), goal: e("goal"),
    words: [["tea", "茶", "chá"], ["water", "水", "shuǐ"], ["drink", "喝", "hē"], ["eat", "吃", "chī"], ["rice", "米饭", "mǐfàn"]].map(([id, a, b]) => ({ id: `w-dummy-${id}`, ...t(a, b) })),
    grammar: [{ id: "g-dummy-cup", title: e("cup"), explain: e("cup"), examples: [t("两杯茶", "liǎng bēi chá")] }],
    dialogues: [{ title: e("dialogue"), lines: lines.map((x, i) => ({ ...x, speaker: i % 2 ? "小明" : "玛丽", voice: i % 2 ? "M3" : "F1" })) }],
    exercises: [
      ex(1, { type: "CHOICE", options: [t("一杯茶", "yì bēi chá"), t("一茶杯", "yì chá bēi")], correct: 0 }), ex(2, { type: "ORDER", pieces: [t("茶", "chá"), t("喝", "hē")], order: [1, 0] }),
      ex(3, { type: "FILL", accepted: ["杯", "bēi"] }), ex(4, { type: "CHOICE", hear: [{ ...t("我喝茶。", "Wǒ hē chá."), voice: "M1" }], options: [{ say: e("tea") }, { say: e("water") }], correct: 0 }),
      ex(5, { type: "CHOICE", options: [{ reading: "shuǐ" }, { reading: "shuí" }], correct: 0 }), ex(6, { type: "CHOICE", options: [t("喝水", "hē shuǐ"), t("吃水", "chī shuǐ")], correct: 0 }),
    ],
    speaking: lines.slice(1), talk: { scene: e("scene"), role: "Mary", opening: lines[0], aims: ["order tea"] },
    provenance: { author: "Writer", verifiedBy: "Second reader", verifiedOn: "2026-12-23", native_speaker_review: "pending" },
  };
};
/** A review lesson: no new words, no new grammar; each question names the unit it is about. */
const review = (unit: string, order: number): Any => { const x = unit4(); return { ...x, id: "a1-05-review", order, kind: "review", words: [], grammar: [], exercises: x.exercises.map((q: Any) => ({ ...q, id: q.id.replace("04-dummy", "05-review"), prompt: { ...q.prompt, en: `Review${unit}. Dummy` } })) }; };
const strip = (l: Lesson) => JSON.parse(JSON.stringify(l, (k, v) => (k === "audio" || k === "back" ? undefined : v))) as Any;
const pol = LESSONS.placementPolicy!, m = pol.results;
const base = () => ({
  lessons: [...LESSONS.lessons.map(strip), unit4()], placement: copy(LESSONS.placement) as Any[],
  policy: { levels: pol.levels, itemsPerLevel: pol.perLevel, passRule: `A level is passed with at least ${pol.passRight} of its ${pol.perLevel} items right.`, messages: { level1: m[0], level2: m[1], level3: m[2], level3OrAbove: m[3], offerLevel1Review: pol.offerReview } as Any },
  declared: { declaredNames: (LESSONS.declared ?? []).filter((w) => !["杯", "上边"].includes(w)).map((word) => ({ word, reading: "x", type: "name", gloss: e("name") })), declaredGrammarForms: [["杯", "bēi"], ["上边", "shàngbian"]].map(([word, reading]) => ({ word, reading, type: "form", source: "HSK 1 grammar outline", gloss: e(word) })) as Any[] },
});
type Pack = ReturnType<typeof base>;

let n = 0;
const run = async (p: Pack, clips: boolean) => {
  const dir = join(T, `p${n++}`), w = (f: string, x: unknown) => writeFileSync(join(dir, f), JSON.stringify(x)), go = () => new Promise<string>((done) => {
    const c = spawn(process.execPath, ["node_modules/tsx/dist/cli.mjs", "scripts/teach/import-lessons.mts", `--pack=${dir}`, `--out=${dir}`], { windowsHide: true }); let o = ""; c.stdout.on("data", (x) => (o += x)); c.stderr.on("data", (x) => (o += x)); c.on("close", (code) => done(`${o}\nexit ${code}`)); });
  mkdirSync(join(dir, "public/teach/audio"), { recursive: true });
  w("manifest.json", { packVersion: "2026-12-23.9", lessons: ["a1.json"], placement: "placement.json", placementPolicy: "policy.json", declared: "declared.json", examLevels: {} });
  w("a1.json", p.lessons); w("placement.json", p.placement); w("policy.json", p.policy); w("declared.json", p.declared);
  let out = await go(), bundle: TeachBundle | null = null;
  if (clips && /exit 0/.test(out)) {
    const A = join(dir, "scripts/teach/audio"), jobs = JSON.parse(readFileSync(join(A, "jobs.json"), "utf8")).jobs as { id: string; lines: { zh: string }[] }[];
    for (const j of jobs) writeFileSync(join(dir, "public/teach/audio", `${j.id}.mp3`), "");
    writeFileSync(join(A, "renders.json"), JSON.stringify(Object.fromEntries(jobs.map((j) => [j.id, { file: `${j.id}.mp3`, seconds: 1 }]))));
    writeFileSync(join(A, "ear-check.json"), JSON.stringify({ clips: Object.fromEntries(jobs.map((j) => [j.id, { pass: true, lines: [{ zh: j.lines[0].zh, pass: true }] }])) }));
    out = await go(); if (/written and read back/.test(out)) bundle = JSON.parse(readFileSync(join(dir, "src/data/teach/bundle.json"), "utf8"));
  }
  return { out, bundle };
};

const REFUSED: [string, RegExp, (p: Pack) => void][] = [
  ["grammar forms not declared", /"杯茶?" in "两杯茶" is not in the official list/, (p) => { p.declared.declaredGrammarForms = []; }],
  ["a declared form without its source", /needs its source/, (p) => { delete p.declared.declaredGrammarForms[0].source; }],
  ["a Level 3 word in a Level 1 lesson", /is not in the official list/, (p) => { p.lessons[3].speaking[0] = t("我喝啤酒。", "Wǒ hē píjiǔ."); }],
  ["author and verifier the same", /author and verifier are the same/, (p) => { p.lessons[3].provenance.verifiedBy = "writer"; }],
  ["verifier still pending", /not verified yet/, (p) => { p.lessons[3].provenance.verifiedBy = "pending independent review"; }],
  ["a date that does not exist", /not a real date/, (p) => { p.lessons[3].provenance.verifiedOn = "2026-02-31"; }],
  ["a date in the future", /is after the import/, (p) => { p.lessons[3].provenance.verifiedOn = "2099-01-01"; }],
  ["a placement level with 4 questions", /placement HSK2: 4 questions/, (p) => { p.placement.splice(p.placement.findIndex((i) => i.level === "HSK2"), 1); }],
  ["the message for passing every level is missing", /"level3OrAbove" is missing/, (p) => { delete p.policy.messages.level3OrAbove; }],
  ["a message that promises a date", /promises a date or a notification/, (p) => { p.policy.messages.level2 = { ...m[1], en: "Level 2 opens in March." }; }],
  ["a message that promises a notification", /promises a date or a notification/, (p) => { p.policy.messages.level3 = { ...m[2], en: "We will send you an email." }; }],
  ["a normal lesson without words", /0 words, at least 5/, (p) => { p.lessons[3].words = []; }],
  ["a review question that names no unit", /names no unit/, (p) => { p.lessons.push(review("", 5)); }],
  ["a review question that names another unit", /names unit 2, but g-dummy-cup is taught in another one/, (p) => { p.lessons.push(review(" (Unit 2)", 5)); }],
  ["a review question that names a unit there is not", /names unit 9/, (p) => { p.lessons.push(review(" (Unit 9)", 5)); }],
  ["two lessons with the same order", /order must be a whole number used once/, (p) => { p.lessons[3].order = 3; }],
];

try {
  if (!LESSONS.lessons.length) throw new Error("no served lessons: nothing to add a Unit 4 to");
  const next = Math.max(...LESSONS.lessons.map((l) => l.order)) + 1, good = base(); good.lessons[good.lessons.length - 1].order = next; good.lessons.push(review(` (Unit ${next})`, next + 1));
  const packs = REFUSED.map(([, , plant]) => { const p = base(); p.lessons.splice(3, p.lessons.length - 4); plant(p); return p; }); // the first 3 units + the dummy
  const [{ out, bundle }, ...results] = await Promise.all([run(good, true), ...packs.map((p) => run(p, false))]);
  if (!bundle) bad.push(`the pack with a Unit 4 was not imported: ${out.trim().split("\n").slice(-4).join(" | ")}`);
  else {
    const all = bundle.lessons, u4 = all.find((l) => l.id === "a1-04-dummy")!, did = LESSONS.lessons.map((l) => ({ lessonId: l.id, done: true, right: 1, total: 1 })), D = 20_000;
    need(all.length === LESSONS.lessons.length + 2 && validateTeach(bundle, TEACH, { needAudio: true }).length === 0, "the new bundle is not valid");
    const step = nextStep(all, "A1", did, [], D); need(step.kind === "LESSON" && step.lesson.id === u4.id, "Unit 4 is not the next lesson after the served ones");
    const after = nextStep(all, "A1", [...did, { lessonId: u4.id, done: true, right: 6, total: 6 }], [], D); need(after.kind === "LESSON" && after.lesson.kind === "review", "the review lesson does not follow Unit 4");
    const rv = all.find((l) => l.id === "a1-05-review")!, end = [...did, { lessonId: u4.id, done: true, right: 6, total: 6 }, { lessonId: rv.id, done: true, right: 5, total: 6, wrong: [rv.exercises[1].id] }], miss = nextStep(all, "A1", end, [{ id: "w-dummy-tea", box: 0, dueDay: D + 9, misses: 1 }], D);
    need(miss.kind === "AGAIN" && miss.missed && miss.lesson.id === u4.id, "a miss in the review does not lead back to Unit 4");
    need(!isOpen(all, "A1", [], u4) && isOpen(all, "A1", did, u4), "Unit 4 opens out of order");
    const c = clientLesson(u4); need(c.level === "1" && c.exercises.length === 6 && !/correct"|accepted|provenance/.test(JSON.stringify(c)), "Unit 4 is not shown like the others");
    need(markExercise(u4.exercises[2], "bēi") && !markExercise(u4.exercises[0], 1), "Unit 4 is not marked");
    need([...u4.words, ...u4.speaking, ...u4.dialogues[0].lines].every((x) => x.audio && bundle.audio[x.audio]), "a Unit 4 text has no clip");
    for (const l of LESSONS.lessons) need(JSON.stringify(all.find((x) => x.id === l.id)) === JSON.stringify(l), `lesson ${l.id} changed when Unit 4 was added`);
  }
  results.forEach((r, i) => { const [name, why] = REFUSED[i]; need(/exit 1/.test(r.out) && why.test(r.out), `NOT REFUSED for its reason: ${name}: ${r.out.trim().split("\n").slice(0, 2).join(" | ")}`); });
} catch (x) { bad.push((x as Error).message); } finally { rmSync(T, { recursive: true, force: true }); }
bad.forEach((b) => console.log(`FAIL ${b}`));
console.log(bad.length ? `UNIT 4 TEST: FAIL (${bad.length})` : `UNIT 4 TEST: PASS, a new lesson goes in with the import alone, and ${REFUSED.length} bad packs are refused`);
process.exit(bad.length ? 1 : 0);
