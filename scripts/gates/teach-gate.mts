// TEACHER GATE. Runs the real engine, the real served bundle and the real source files. No network, no database, no AI call. RED when:
//   placement   the test does not find the right start level, or a key leaves the server
//   path        lessons are not in order, a weak point does not change the next step, or due words are not reviewed
//   language    an explanation language is missing a string, is in the wrong script, or the AI is not told to use it
//   cap         a learner can pass the daily money or message cap, also with many requests at the same moment
//   content     a lesson that is not from a verified pack is served (test material, missing checker, missing language, unchecked clip)
//   engine      src/teach names a product or language, or imports anything from outside itself
// Every part is loaded separately, so on code without the teacher each part says itself that it is missing.
// Run: npx tsx scripts/gates/teach-gate.mts [--red]
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";

type Mod = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const ROOT = process.cwd();
const load = async (p: string): Promise<Mod | null> => (existsSync(join(ROOT, p)) ? { ...(await import(pathToFileURL(join(ROOT, p)).href)) } : null);
const walk = (d: string): string[] => (existsSync(d) ? readdirSync(d).flatMap((n) => { const f = join(d, n); return statSync(f).isDirectory() ? walk(f) : /\.(tsx?|json)$/.test(n) ? [f] : []; }) : []);

const E = "src/teach/engine";
const world = async () => ({
  placement: await load(`${E}/placement.ts`), path: await load(`${E}/path.ts`), review: await load(`${E}/review.ts`), mark: await load(`${E}/mark.ts`), cap: await load(`${E}/cap.ts`), talk: await load(`${E}/talk.ts`),
  validate: await load(`${E}/validate.ts`), types: await load(`${E}/types.ts`), strings: await load("src/teach/ui/strings.ts"), product: await load("src/lib/teach/product.ts"),
  fixture: await load("scripts/teach/fixtures/fixture.ts"),
  bundle: existsSync(join(ROOT, "src/data/teach/bundle.json")) ? JSON.parse(readFileSync(join(ROOT, "src/data/teach/bundle.json"), "utf8")) : null,
  files: Object.fromEntries(walk(join(ROOT, "src")).filter((f) => !f.endsWith("bundle.json")).map((f) => [relative(ROOT, f).replace(/\\/g, "/"), readFileSync(f, "utf8")])) as Record<string, string>,
  clip: (f: string) => existsSync(join(ROOT, "public/teach/audio", f)),
  // the cap's store with the same rule as the SQL in store.ts: test and add in ONE step
  store: () => { const d = new Map<string, { turns: number; units: number }>(); return {
    d, async reserve(u: string, day: string, units: number, maxT: number, maxU: number) { const r = d.get(u + day) ?? { turns: 0, units: 0 }; if (r.turns + 1 > maxT || r.units + units > maxU) return false; d.set(u + day, { turns: r.turns + 1, units: r.units + units }); return true; },
    async settle(u: string, day: string, res: number, real: number, back: boolean) { const r = d.get(u + day)!; d.set(u + day, { turns: r.turns - (back ? 1 : 0), units: r.units - res + real }); },
    async used(u: string, day: string) { return d.get(u + day) ?? { turns: 0, units: 0 }; } }; },
});
type World = Awaited<ReturnType<typeof world>>;

async function check(w: World): Promise<string[]> {
  const bad: string[] = [], need = (part: string, ok: unknown, m: string) => { if (!ok) bad.push(`${part}: ${m}`); };
  const part = async (name: string, mods: unknown[], run: () => Promise<void> | void) => { if (mods.some((m) => !m)) { bad.push(`${name}: MISSING, this code has no such part`); return; } try { await run(); } catch (e) { bad.push(`${name}: threw ${(e as Error).message}`); } };
  const route = w.files["src/app/api/teach/[action]/route.ts"], ai = w.files["src/lib/teach/ai.ts"], store = w.files["src/lib/teach/store.ts"];
  const fx = w.fixture?.fixture();

  await part("placement", [w.placement, fx, route, w.product], () => {
    const run = (know: string[]) => { const a: { id: string; choice: number | null }[] = []; for (let i = 0; i < 20; i++) { const s = w.placement!.placementStep(fx.placement, a); if (s.done) return s; for (const q of s.items) a.push({ id: q.id, choice: know.includes(q.level) ? q.correct : null }); } return { start: "never ends" }; };
    need("placement", run([]).start === "A1", `a beginner starts at ${run([]).start}`);
    need("placement", run(["A1"]).start === "A2", `a learner who passes A1 starts at ${run(["A1"]).start}`);
    need("placement", run(["A1", "A2"]).start === "B1", `a learner who passes A1 and A2 starts at ${run(["A1", "A2"]).start}`);
    need("placement", run(["A2"]).start === "A1", "a learner who fails A1 may not skip it");
    const three = fx.placement.map((q: Mod, i: number) => ({ id: q.id, choice: i % 5 < 3 ? q.correct : null }));
    need("placement", w.placement!.placementStep(fx.placement, three).start === "A1", "3 of 5 must not pass a level");
    need("placement", !/correct|provenance/.test(JSON.stringify(fx.placement.map(w.product!.clientPlacement))), "the key reaches the browser");
    need("placement", /placementStep\(LESSONS\.placement/.test(route) && /clientPlacement/.test(route), "the API does not mark it on the server");
  });

  await part("path", [w.path, w.review, w.mark, fx, route], () => {
    const { nextStep, warmUp, isOpen } = w.path!, L = fx.lessons, D = 20000, did = (...ids: string[]) => ids.map((lessonId) => ({ lessonId, done: true, right: 6, total: 6 }));
    need("path", nextStep([...L].reverse(), "A1", [], [], D).lesson?.id === "fx-a1-1", "a beginner does not get lesson 1 first");
    need("path", nextStep(L, "A1", did("fx-a1-1"), [], D).lesson?.id === "fx-a1-2", "lesson 2 does not follow lesson 1");
    need("path", nextStep(L, "A2", [], [], D).lesson?.id === "fx-a2-1", "an A2 learner does not start at A2");
    need("path", nextStep(L, "A1", did(...L.map((l: Mod) => l.id)), [], D).kind === "FINISHED", "no end when every lesson is done");
    const weakG = [{ id: "fx-a1-1-g1", box: 0, dueDay: D, misses: 2 }], weakW = [{ id: "fx-a1-1-w1", box: 0, dueDay: D + 9, misses: 3 }];
    const again = nextStep(L, "A1", did("fx-a1-1"), weakG, D); need("path", again.kind === "AGAIN" && again.lesson.id === "fx-a1-1", "a weak grammar point does not bring its lesson back");
    need("path", warmUp(L, L[1], did("fx-a1-1"), weakW)[0]?.exercise.id === "fx-a1-1-e1" && warmUp(L, L[1], did("fx-a1-1"), []).length === 0, "a weak word does not change the next lesson");
    const due = L[0].words.concat(L[1].words).map((x: Mod) => ({ id: x.id, box: 1, dueDay: D, misses: 0 }));
    need("path", nextStep(L, "A1", did("fx-a1-1"), due, D).kind === "REVIEW", "due words are not reviewed first");
    need("path", !isOpen(L, "A1", [], L[1]) && isOpen(L, "A1", [], L[0]) && isOpen(L, "A1", did("fx-a1-1"), L[1]), "lessons open out of order");
    const n = w.review!.newWord("x", D), no = w.review!.answered(n, false, D), up = w.review!.answered(n, true, D); need("path", no.dueDay === D && no.misses === 1 && up.dueDay > D + 1 && w.review!.answered(no, true, D).misses === 0, "a missed word does not come back today");
    const m = w.mark!.markExercise, [c, , o, , f] = L[0].exercises;
    need("path", m(c, 1) && !m(c, 0) && !m(c, "1") && m(o, [1, 0]) && !m(o, [0, 1]) && !m(o, [1, 1]) && m(f, " 测试四。") && !m(f, "测试五") && !m(f, null), "an exercise is marked wrongly");
    need("path", !/correct"|"accepted"|"order"|"why"|"role"|"aims"|provenance/.test(JSON.stringify(w.product!.clientLesson(L[0]))), "a key or the AI's instructions reach the browser");
    const hidden = L[0].exercises.find((e: Mod) => e.hear); need("path", !JSON.stringify(w.product!.clientExercise(hidden)).includes(hidden.hear[0].text), "a listening question sends its text before the answer");
    need("path", /mayOpen\(user\.id, lesson\)/.test(route) && /recordResults\(user\.id, talkResults/.test(route), "the API does not check the order, or conversation mistakes are not saved");
  });

  await part("language", [w.strings, w.talk, w.types, fx, w.product], () => {
    const S = w.strings!.STRINGS, langs: string[] = [...w.types!.UI_LANGS]; need("language", langs.join() === "en,ur-Latn,ar", `languages are ${langs.join()}`);
    for (const l of langs) for (const k of Object.keys(S.en)) {
      const v = S[l]?.[k]; need("language", typeof v === "string" && v.trim(), `${l}: "${k}" missing`);
      if (l === "ur-Latn") need("language", !/\p{Script=Arabic}/u.test(v ?? ""), `ur-Latn: "${k}" is not in Roman letters`);
      if (l === "ar") need("language", /\p{Script=Arabic}/u.test(v ?? ""), `ar: "${k}" has no Arabic`);
      if (l !== "en" && String(S.en[k]).length > 25) need("language", v !== S.en[k], `${l}: "${k}" is still English`);
    }
    need("language", w.strings!.dirOf("ar") === "rtl" && w.strings!.dirOf("ur-Latn") === "ltr", "wrong text direction");
    const sys = (l: string) => w.talk!.buildTalk(w.product!.TEACH, fx.lessons[0], l, [], [], "x").system;
    need("language", /Roman \(Latin\) letters only/.test(sys("ur-Latn")) && /Arabic/.test(sys("ar")) && /simple English/.test(sys("en")), "the AI is not told the learner's language");
    need("language", /profileOf\(user\.id\)/.test(route ?? "") && /uiLang/.test(store ?? ""), "the choice is not saved or not used");
  });

  await part("cap", [w.cap, w.talk, fx, ai, store, w.product], async () => {
    const C = w.cap!, now = Date.UTC(2026, 11, 23, 12), rates = { input: 2, output: 10, cacheRead: 0.1, cacheWrite5m: 2.5 };
    const st = w.store(); let calls = 0; const units = 200, spend = async (real: number | null, value: string | null = "ok") => C.underCap(st, "u", now, units, async () => { calls++; await new Promise((r) => setTimeout(r, 1)); return { value, realUnits: real }; });
    await Promise.all(Array.from({ length: 60 }, () => spend(null))); let u = await st.used("u", C.utcDay(now));
    need("cap", calls <= Math.floor(C.DAILY_UNITS / units) && u.units <= C.DAILY_UNITS, `60 requests at once made ${calls} calls and ${u.units} units (cap ${C.DAILY_UNITS})`);
    need("cap", (await C.underCap(st, "u", now + 86_400_000, units, async () => ({ value: "ok", realUnits: 1 }))).ok, "the next day does not open again");
    const s2 = w.store(); let n = 0; for (let i = 0; i < 100; i++) if ((await C.underCap(s2, "u", now, 1, async () => { n++; return { value: "ok", realUnits: 0.4 }; })).ok === false) break;
    need("cap", n === C.DAILY_TURNS, `${n} cheap calls in a day, the cap is ${C.DAILY_TURNS}`);
    const s3 = w.store(); await C.underCap(s3, "u", now, 100, async () => ({ value: null, realUnits: 0 })); u = await s3.used("u", C.utcDay(now)); need("cap", u.turns === 0 && u.units === 0, "a call that was refused by the provider is charged to the learner");
    const s4 = w.store(); await C.underCap(s4, "u", now, 100, async () => { throw new Error("x"); }).catch(() => {}); u = await s4.used("u", C.utcDay(now)); need("cap", u.units === 100, "a call with unknown cost is not counted");
    need("cap", (await C.underCap(w.store(), "u", now, C.DAILY_UNITS + 1, async () => ({ value: "ok", realUnits: 1 }))).ok === false, "one call may cost more than the whole day");
    const long = "测".repeat(5000), turns = w.talk!.cleanTurns(Array.from({ length: 99 }, () => ({ who: "learner", text: long }))), p = w.talk!.buildTalk(w.product!.TEACH, fx.lessons[0], "ar", [], turns, long);
    need("cap", p.bytes < 14_000 && C.ceilingUnits(rates, p.bytes, w.talk!.MAX_TOKENS) < C.DAILY_UNITS / 2, `a crafted request can send ${p.bytes} bytes`);
    need("cap", (C.DAILY_UNITS / C.UNITS_PER_DOLLAR) * 31 < 12 * 0.5, "a month at the cap costs more than half of $12");
    need("cap", /return underCap<TalkReply>\(capStore/.test(ai) && /maxRetries: 0/.test(ai), "the AI call is not inside the cap");
    need("cap", /ON CONFLICT \("userId","day"\) DO UPDATE[\s\S]{0,140}WHERE d\."turns" \+ 1 <= \$\{maxTurns\} AND d\."units" \+ EXCLUDED\."units" <= \$\{maxUnits\}/.test(store), "the database does not test and add in one step");
    for (const [f, t] of Object.entries(w.files)) if (/teach/.test(f) && f !== "src/lib/teach/ai.ts" && /messages\.(create|stream|parse)|getAnthropicClient/.test(t)) need("cap", false, `${f} calls the AI outside the cap`);
  });

  await part("content", [w.validate, w.bundle, w.product, fx], () => {
    const v = (b: unknown, o: object) => w.validate!.validateTeach(b, w.product!.TEACH, o) as string[];
    for (const e of v(w.bundle, { needAudio: true })) need("content", false, e);
    for (const a of Object.values(w.bundle.audio ?? {}) as Mod[]) need("content", w.clip(a.file), `clip file ${a.file} is not in public/teach/audio`);
    need("content", v(fx, { needAudio: false }).length > 0, "the validator lets test material through");
    need("content", v(fx, { needAudio: false, allowFixture: true }).length === 0, `the test lessons are broken: ${v(fx, { needAudio: false, allowFixture: true })[0]}`);
    need("content", v(fx, { needAudio: true, allowFixture: true }).some((e) => /clip/.test(e)), "a lesson without checked audio passes");
    for (const [f, t] of Object.entries(w.files)) if (/fixtures?\//.test(t) && /import|require/.test(t)) need("content", !/(from|import\(|require\()\s*["'][^"']*fixture/.test(t), `${f} imports test material`);
    need("content", /s\.coming/.test(w.files["src/teach/ui/Home.tsx"] ?? "") && /ready=\{LESSONS_IN\}/.test(w.files["src/app/(app)/learn/page.tsx"] ?? ""), "the page does not say lessons are coming when there are none");
  });

  const eng = Object.entries(w.files).filter(([f]) => f.startsWith("src/teach/"));
  await part("engine", [eng.length], () => {
    for (const [f, t] of eng) {
      const m = /\b(Chinese|Mandarin|HSK|Hanzi|zh-CN|Japanese|Korean|French|Spanish|German|Italian|Portuguese|Dutch|Almi(?!World)[A-Z]\w+)\b|\p{Script=Han}/u.exec(t); need("engine", !m, `${f} names a product or language: "${m?.[0]}"`);
      for (const i of t.matchAll(/(?:from|import\()\s*["']([^"']+)["']/g)) need("engine", i[1].startsWith("./") || /^\.\.\/(engine|ui)\//.test(i[1]) || (f.startsWith("src/teach/ui/") && /^(react|next\/navigation)$/.test(i[1])), `${f} imports ${i[1]}`);
    }
  });
  return bad;
}

const fresh = await world(), found = await check(fresh);
if (!process.argv.includes("--red")) {
  found.slice(0, 40).forEach((e) => console.log(`FAIL ${e}`));
  console.log(found.length ? `TEACHER GATE FAIL (${found.length})` : `TEACHER GATE PASS (${fresh.bundle.packVersion === null ? "no verified lessons yet: nothing is shown" : `${fresh.bundle.lessons.length} verified lessons`})`);
  process.exit(found.length ? 1 : 0);
}
if (found.length) { console.log("TEACHER --red: FAIL, the clean run is not green"); process.exit(1); }

const good = () => { const b = fresh.fixture!.fixture(); return JSON.parse(JSON.stringify(b).replace(/FIXTURE ?/g, "").replace(/fixture-/g, "")); };
const withClips = (b: Mod) => { const add = (t: Mod) => { t.audio = `c${Object.keys(b.audio).length}`; b.audio[t.audio] = { file: "x.mp3", text: t.text, seconds: 1, earCheck: "PASS" }; }; b.packVersion = "2026-12-23.1"; for (const l of b.lessons) { [...l.words, ...l.grammar.flatMap((g: Mod) => g.examples), ...l.dialogues.flatMap((d: Mod) => d.lines), ...l.exercises.flatMap((e: Mod) => e.hear ?? []), ...l.speaking, l.talk.opening].forEach(add); } return b; };
const src = (w: World, f: string, a: string | RegExp, b: string) => { const t = w.files[f].replace(a, b); if (t === w.files[f]) throw new Error(`plant did not change ${f}`); w.files[f] = t; };
const R = "src/app/api/teach/[action]/route.ts";
const PLANTS: [string, string, (w: World) => void][] = [
  ["placement starts everybody at A1", "placement", (w) => { w.placement!.placementStep = () => ({ done: true, start: "A1" }); }],
  ["placement passes a level with 3 of 5", "placement", (w) => { const f = w.placement!.placementStep; w.placement!.placementStep = (b: Mod[], a: Mod[]) => { const s = f(b, a); return s.done && a.length === b.length && s.start === "A1" && a.filter((x) => x.choice !== null).length === 6 ? { ...s, start: "A2" } : s; }; }],
  ["the placement key is sent to the browser", "placement", (w) => { w.product!.clientPlacement = (i: unknown) => i; }],
  ["lessons in file order instead of path order", "path", (w) => { w.path!.nextStep = (all: Mod[]) => ({ kind: "LESSON", lesson: all[0], focus: [] }); }],
  ["weak words do not change the next lesson", "path", (w) => { w.path!.warmUp = () => []; }],
  ["every lesson is open at once", "path", (w) => { w.path!.isOpen = () => true; }],
  ["a listening question shows its text", "path", (w) => { w.product!.clientExercise = (e: unknown) => e; }],
  ["two options are the same in Arabic", "content", (w) => { const b = withClips(good()); const o = b.lessons[0].exercises[3].options; o[1].say.ar = o[0].say.ar; w.bundle = b; w.clip = () => true; }],
  ["conversation mistakes are not saved", "path", (w) => src(w, R, "talkResults(", "noResults(")],
  ["an Arabic string is missing", "language", (w) => { const S = w.strings!.STRINGS; w.strings!.STRINGS = { ...S, ar: { ...S.ar, cap: "" } }; }],
  ["Urdu in Arabic script", "language", (w) => { const S = w.strings!.STRINGS; w.strings!.STRINGS = { ...S, "ur-Latn": { ...S["ur-Latn"], learn: "سیکھیں" } }; }],
  ["the AI always explains in English", "language", (w) => { const f = w.talk!.buildTalk; w.talk!.buildTalk = (c: unknown, l: unknown, _u: unknown, ...r: unknown[]) => f(c, l, "en", ...r); }],
  ["the cap reads first and adds later (race)", "cap", (w) => { const mk = w.store; w.store = () => { const s = mk(), r = s.reserve; s.reserve = async (...a) => { const u = await s.used(a[0], a[1]); if (u.units + a[2] > a[4] || u.turns + 1 > a[3]) return false; await new Promise((x) => setTimeout(x, 1)); return r(a[0], a[1], a[2], Infinity, Infinity); }; return s; }; }],
  ["no cap at all", "cap", (w) => { w.cap!.underCap = async (_s: unknown, _u: unknown, _n: unknown, _x: unknown, call: () => Promise<Mod>) => ({ ok: true, value: (await call()).value, left: 9 }); }],
  ["the SQL adds without testing the cap", "cap", (w) => src(w, "src/lib/teach/store.ts", /WHERE d\."turns"[^`]*/, "")],
  ["the API calls the AI directly", "cap", (w) => { w.files[R] += "\ngetAnthropicClient().messages.create({});"; }],
  ["the test lessons are served", "content", (w) => { w.bundle = { ...w.fixture!.fixture(), packVersion: "2026-12-23.1" }; }],
  ["lessons without a pack version", "content", (w) => { w.bundle = { ...withClips(good()), packVersion: null }; }],
  ["author and checker are the same", "content", (w) => { const b = withClips(good()); b.lessons[0].provenance.verifiedBy = b.lessons[0].provenance.author; w.bundle = b; w.clip = () => true; }],
  ["a lesson without Arabic", "content", (w) => { const b = withClips(good()); b.lessons[0].title.ar = ""; w.bundle = b; w.clip = () => true; }],
  ["a clip made for another sentence", "content", (w) => { const b = withClips(good()); b.lessons[0].words[0].text += "了"; w.bundle = b; w.clip = () => true; }],
  ["the site imports the test lessons", "content", (w) => { w.files["src/lib/teach/product.ts"] += '\nimport { fixture } from "../../../scripts/teach/fixtures/fixture.ts";'; }],
  ["the engine names one language", "engine", (w) => { w.files[`${E}/talk.ts`] += "\n// Mandarin only"; }],
  ["the engine imports product code", "engine", (w) => { w.files[`${E}/cap.ts`] += '\nimport { prisma } from "@/lib/prisma";'; }],
];
let blind = 0;
{ const w = await world(); w.bundle = withClips(good()); w.clip = () => true; const e = await check(w); if (e.length) { blind++; console.log(`BLIND control: a complete verified bundle is refused: ${e[0]}`); } }
for (const [name, part, plant] of PLANTS) { const w = await world(); plant(w); const e = await check(w), hit = e.find((x) => x.startsWith(`${part}:`)); if (!hit) { blind++; console.log(`BLIND ${name}`); } else if (process.argv.includes("--show")) console.log(`caught: ${name} → ${hit}`); }
console.log(blind ? `TEACHER --red: FAIL, ${blind} not caught` : `TEACHER --red: all ${PLANTS.length} planted faults caught, and a complete bundle passes`);
process.exit(blind ? 1 : 0);
