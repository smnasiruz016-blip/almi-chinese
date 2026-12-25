// TEACHER GATE. Runs the real engine, the real served bundle and the real source files. No network, no database, no AI call. RED when:
//   placement   the test does not find the right start level, or a key leaves the server
//   path        lessons are not in order, a weak point does not change the next step, or due words are not reviewed
//   language    an explanation language is missing a string, is in the wrong script, or the AI is not told to use it
//   cap         a learner can pass the daily money or message cap, also with many requests at the same moment
//   content     a lesson that is not from a verified pack is served (test material, missing checker, missing language, unchecked clip)
//   scene       the AI does not get a lesson's role in full, a doctor's scene may advise, or a person speaks with another one's voice
//   words       a served Chinese text uses a word outside the official list and the declared names and forms
//   honesty     a screen or a lesson says a teacher or a native speaker checked it, or the quality line is not the agreed one
//   guest       the preview guest exists anywhere but on a Vercel preview, or can reach the database or the AI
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
  fixture: await load("scripts/teach/fixtures/fixture.ts"), words: await load("scripts/teach/words.ts"),
  bundle: existsSync(join(ROOT, "src/data/teach/bundle.json")) ? JSON.parse(readFileSync(join(ROOT, "src/data/teach/bundle.json"), "utf8")) : null,
  files: Object.fromEntries(walk(join(ROOT, "src")).filter((f) => !f.endsWith("bundle.json")).map((f) => [relative(ROOT, f).replace(/\\/g, "/"), readFileSync(f, "utf8")])) as Record<string, string>,
  guest: await load("src/lib/teach/guest.ts"),
  served: JSON.parse(JSON.stringify((await load("src/lib/teach/product.ts"))?.LESSONS?.lessons ?? [])) as Mod[], // the real lessons, also when a plant swaps the bundle
  clips: existsSync(join(ROOT, "scripts/teach/audio/jobs.json")) ? (JSON.parse(readFileSync(join(ROOT, "scripts/teach/audio/jobs.json"), "utf8")).jobs as Mod[]) : null,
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
    const run = (know: string[]) => { const a: { id: string; choice: number | null }[] = []; for (let i = 0; i < 20; i++) { const s = w.placement!.placementStep(fx.placement, fx.placementPolicy, a); if (s.done) return s; for (const q of s.items) a.push({ id: q.id, choice: know.includes(q.level) ? q.correct : null }); } return { passed: "never ends" }; };
    for (const [know, n, asked] of [[[], 0, 5], [["HSK1"], 1, 10], [["HSK1", "HSK2"], 2, 15], [["HSK1", "HSK2", "HSK3"], 3, 15], [["HSK2", "HSK3"], 0, 5], [["HSK1", "HSK3"], 1, 10]] as [string[], number, number][]) { const s = run(know); need("placement", s.passed === n && s.asked === asked, `knows ${know.join("+") || "nothing"}: ${s.passed} levels passed after ${s.asked} questions, ${n} after ${asked} wanted`); }
    const four = fx.placement.map((q: Mod, i: number) => ({ id: q.id, choice: i % 5 < 4 ? q.correct : null })); need("placement", w.placement!.placementStep(fx.placement, fx.placementPolicy, four).passed === 3, "4 of 5 must pass a level");
    const { placedCode, placedFrom } = w.placement!, T = w.product!.TEACH; need("placement", [0, 1, 2, 3].every((n) => placedFrom(placedCode(n), fx.placementPolicy) === n) && placedFrom("A1", fx.placementPolicy) === null && placedFrom("PLACED:9", fx.placementPolicy) === null, "a saved placement is not read back");
    need("placement", T.startAfter(0) === "A1" && [1, 2, 3].every((n) => T.startAfter(n) === null), "a learner above Level 1 is put into lessons that do not exist");
    const three = fx.placement.map((q: Mod, i: number) => ({ id: q.id, choice: i % 5 < 3 ? q.correct : null }));
    need("placement", w.placement!.placementStep(fx.placement, fx.placementPolicy, three).passed === 0, "3 of 5 must not pass a level");
    need("placement", !/correct|provenance/.test(JSON.stringify(fx.placement.map(w.product!.clientPlacement))), "the key reaches the browser");
    need("placement", /placementStep\(LESSONS\.placement, policy, answers\)/.test(route) && /message: policy\.results\[s\.passed\]/.test(route) && /clientPlacement/.test(route), "the API does not mark it on the server");
  });

  await part("path", [w.path, w.review, w.mark, fx, route, w.product], () => {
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
    // the review of Level 1: open to a learner placed above it, locked for everybody else until the units before it are done
    const real = w.served, rev = real.find((l: Mod) => l.kind === "review"), units = real.filter((l: Mod) => l.kind !== "review"), allUnits = units.map((l: Mod) => ({ lessonId: l.id, done: true, right: 1, total: 1 }));
    if (rev) {
      need("path", isOpen(real, "A1", [], rev, true), "a learner placed at Level 2 or 3 cannot open the review they are offered");
      need("path", !isOpen(real, "A1", [], rev) && !isOpen(real, "A1", allUnits.slice(0, -1), rev, false) && isOpen(real, "A1", allUnits, rev), "the review is open to a learner who was not placed above Level 1, or stays shut after the units");
      need("path", units.slice(1).every((l: Mod) => !isOpen(real, "A1", [], l, true)), "a placed learner may open every unit, not only the review");
      const q = rev.exercises.find((e: Mod) => e.back?.length && e.back[0] !== units[0].id), missed = [{ lessonId: rev.id, done: false, right: 0, total: 1, wrong: [q.id] }], unit = real.find((l: Mod) => l.id === q.back[0]);
      need("path", isOpen(real, "A1", missed, unit, true), "the unit a missed review question sends a placed learner to is locked");
      need("path", w.product!.REVIEW_ID === rev.id, "the offer leads to another lesson than the review");
    }
    const LP = w.files["src/app/(app)/learn/[lesson]/page.tsx"], HP = w.files["src/app/(app)/learn/page.tsx"], UH = w.files["src/teach/ui/Home.tsx"], UP = w.files["src/teach/ui/Placement.tsx"];
    need("path", /done, lesson, p\.above\)/.test(route) && /done, lesson, p\.above\)/.test(LP) && /isOpen\(all, start, done, l, p\.above\)/.test(HP) && /above: placed !== null && placed > 0/.test(store), "the page, the API or the list does not know that the learner was placed above Level 1");
    need("path", /\$\{home\}\/\$\{p\.placed\.offer\.id\}/.test(UH) && /\$\{home\}\/\$\{end\.offer\.id\}/.test(UP) && !/post\("profile", \{ start: FIRST/.test(UP), "the offer does not open the review");
    for (const l of w.served) for (const g of l.grammar) need("path", JSON.stringify(w.product!.focusOf(g.id)) === JSON.stringify(g.title), `the next step names ${g.id} in one language only`);
    const rv = { ...L[1], id: "fx-review", order: 3, kind: "review", words: [], grammar: [], exercises: L[0].exercises.map((e: Mod) => ({ ...e, id: `rv-${e.id}`, back: ["fx-a1-1"] })) }, LR = [L[0], L[1], rv], allDid = did("fx-a1-1", "fx-a1-2", "fx-review");
    const missedIt = allDid.map((l) => (l.lessonId === "fx-review" ? { ...l, wrong: ["rv-fx-a1-1-e1"] } : l)), st = (misses: number) => [{ id: "fx-a1-1-w1", box: 0, dueDay: D + 9, misses }], go = nextStep(LR, "A1", missedIt, st(1), D);
    need("path", go.kind === "AGAIN" && go.missed && go.lesson.id === "fx-a1-1" && go.focus.join() === "fx-a1-1-w1", "a question missed ONCE in a review does not send the learner back to its unit");
    need("path", nextStep(LR, "A1", missedIt, st(0), D).kind === "FINISHED" && nextStep(LR, "A1", allDid, st(1), D).kind === "FINISHED", "the learner is sent back although the point is known again, or was not missed in the review");
    for (const r of w.served.filter((l: Mod) => l.kind === "review")) for (const e of r.exercises) {
      const units = (/\(Units? ([^)]*)\)/.exec(e.prompt.en)?.[1].match(/\d+/g) ?? []).map((k: string) => w.served.find((l: Mod) => l.level === r.level && l.order === Number(k))?.id); // read from the learner's text, not from `back`
      const one = nextStep(w.served, "A1", w.served.map((l: Mod) => ({ lessonId: l.id, done: true, right: 1, total: 1, wrong: l.id === r.id ? [e.id] : [] })), e.tests.map((id: string) => ({ id, box: 0, dueDay: D + 9, misses: 1 })), D);
      need("path", units.length && units.join() === (e.back ?? []).join() && one.kind === "AGAIN" && one.lesson.id === units[0], `${e.id}: a miss does not lead to the unit it names`);
    }
    need("path", /back: right \? \[\] : backTo\(e\)/.test(route) && /s\.missed/.test(w.files["src/teach/ui/ExerciseCard.tsx"]) && /wrong: a\.filter/.test(store), "the answer does not link back to the unit, or the missed questions are not kept");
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
    need("cap", (C.DAILY_UNITS / C.UNITS_PER_DOLLAR) * 31 < 15 * 0.5, "a month at the cap costs more than half of $15");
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

  await part("scene", [w.talk, w.product, w.clips, w.cap, w.served.length], () => {
    const rates = { input: 2, output: 10, cacheRead: 0.1, cacheWrite5m: 2.5 }, of = new Map(w.clips!.map((c) => [c.id, c.lines[0]])), V = w.product!.TEACH_VOICES as Record<string, string>;
    for (const l of w.served) {
      const p = w.talk!.buildTalk(w.product!.TEACH, l, "ar", [], [], "x"), role = l.talk.role as string;
      need("scene", p.system.includes(role.replace(/\.$/, "")) && /Never give medical, legal or money advice/.test(p.system) && /unless the role itself tells you to step out/.test(p.system), `${l.id}: the AI does not get the whole role, or may give advice`);
      if (/\b(doctor|nurse|clinic)\b/i.test(role)) need("scene", /never gives real medical advice/i.test(role) && /see a real doctor/.test(role) && /call local emergency services/.test(role), `${l.id}: the doctor's scene lost its way out (a real doctor, local emergency services)`);
      need("scene", w.cap!.ceilingUnits(rates, p.bytes + 2 * 7 * 1200, w.talk!.MAX_TOKENS) < w.cap!.DAILY_UNITS / 2, `${l.id}: one message of its conversation costs half a day's cap`);
      const who = /^(Teacher Wang|Mary|Ali)\b/.exec(role)?.[1], want = { "Teacher Wang": "M1", Mary: "F1", Ali: "M2" }[who ?? ""] ?? "F2";
      need("scene", of.get(l.talk.opening.audio)?.voice === V[want], `${l.id}: the conversation is opened by ${of.get(l.talk.opening.audio)?.voice}, not by the voice of its role (${want})`);
      const cast: Record<string, string> = { 玛丽: "F1", 王老师: "M1", 阿里: "M2", 小明: "M3", 售货员: "F2", 医生: "F2" };
      for (const t of l.dialogues.flatMap((d: Mod) => d.lines)) { const c = of.get(t.audio), v = cast[t.speaker]; need("scene", v && c?.voice === V[v] && (v !== "M3" || c?.pitch), `${l.id}: ${t.speaker} speaks with ${c?.voice}${c?.pitch ?? ""}`); }
    }
    for (const l of w.served) for (const t of [...l.words, ...l.grammar.flatMap((g: Mod) => g.examples), ...l.speaking]) if (w.product!.hasErhua(t)) need("scene", of.get(t.audio)?.voice === V[w.product!.ERHUA_VOICE], `${l.id}: ${t.text} ends in 儿 and is spoken by ${of.get(t.audio)?.voice}, a voice that does not say it`);
    need("scene", new Set(Object.values(V)).size === Object.keys(V).length, "two people have the same voice");
  });

  await part("words", [w.words, w.bundle], () => { for (const e of w.words!.checkWords(w.bundle, w.bundle.declared ?? []) as string[]) need("words", false, e); });

  await part("honesty", [w.strings, w.bundle, w.cap], () => {
    const claim = /\b(teachers?|native[- ]speakers?|humans?|experts?|linguists?|professionals?|professors?|tutors?)\b[^.]{0,40}\b(checked|verified|reviewed|approved|written|made|proofread)\b|\b(checked|verified|reviewed|approved|written|made|proofread)\b[^.]{0,20}\bby\b[^.]{0,25}\b(teachers?|native|humans?|experts?|linguists?|professionals?|professors?|tutors?)\b|(ustad|ahl-e-zaban|mahir\w*)\b[^.]{0,30}\b(check|verify|tasdeeq)|راجعه?ا? (معلم|مدرس|متحدث|خبير)|دققه?ا? (معلم|مدرس|متحدث|خبير)/iu;
    for (const [f, t] of Object.entries(w.files)) if (/\.tsx?$/.test(f) && /^src\/(app|components|teach|lib\/teach)\//.test(f)) { const m = claim.exec(t.replace(/^\s*(\/\/|\*|\/\*).*$/gm, "")); need("honesty", !m, `${f} claims a person checked the lessons: "${m?.[0]}"`); }
    const said = JSON.stringify([w.bundle.lessons, w.bundle.placement, w.bundle.placementPolicy], (k, v) => (k === "provenance" ? undefined : v)), m = claim.exec(said); need("honesty", !m, `the lessons claim a person checked them: "${m?.[0]}"`);
    for (const [u, t] of Object.entries(w.strings!.STRINGS) as [string, Mod][]) need("honesty", (t.pro.match(/\d+/g) ?? []).join() === `15,${w.cap!.DAILY_TURNS}`, `${u}: the note about paid accounts says ${t.pro.match(/\d+/g)}, the price is 15 dollars a month with ${w.cap!.DAILY_TURNS} messages a day`);
    need("honesty", w.strings!.STRINGS.en.quality === "AI-written, AI-reviewed", "the quality line is not the agreed one");
  });

  await part("guest", [w.guest, w.files["src/lib/teach/guest.ts"]], () => {
    const old = process.env.VERCEL_ENV, on = (v?: string) => { if (v === undefined) delete process.env.VERCEL_ENV; else process.env.VERCEL_ENV = v; return w.guest!.guestsAllowed() || w.guest!.isGuest("preview-guest"); };
    const open = [undefined, "production", "development", ""].filter(on), pre = on("preview"); on(old);
    need("guest", !open.length, `the guest exists where VERCEL_ENV is ${open.map(String).join(", ")}`); need("guest", pre, "the guest does not exist on a preview");
    const row = w.guest!.lessonRows({ x: { a: 1, b: 0, "": 1 } })[0]; need("guest", row.done && Object.keys(row.answers).join() === "a,b" && !w.guest!.lessonRows({ x: { a: 1 } })[0].done, "the finished mark of a lesson is counted as an answer");
    const { pack, unpack } = w.guest!, D = 20_000, all = { p: { uiLang: "ur-Latn", startLevel: "PLACED:3" }, w: Object.fromEntries(w.served.flatMap((l: Mod) => [...l.words, ...l.grammar]).map((x: Mod, i: number) => [x.id, [(i * 5) % 7, D + ((i * 37) % 91), (i * 3) % 5]])), l: Object.fromEntries(w.served.map((l: Mod, k: number) => [l.id, { ...Object.fromEntries(l.exercises.map((e: Mod, i: number) => [e.id, (i * 7 + k) % 3 ? 1 : 0])), "": 1 }])) };
    const full = pack(all); need("guest", full.length < 3500, `the guest's cookie grows to ${full.length} signs; a browser drops it at 4,096`);
    const flat = (s: Mod) => JSON.stringify([s.p, Object.entries(s.w).sort(), Object.entries(s.l).map(([k, v]) => [k, Object.entries(v as object).sort()]).sort()]);
    const some = { w: { [w.served[0].words[1].id]: [0, D, 1] }, l: { [w.served[0].id]: { [w.served[0].exercises[2].id]: 0 } } }; need("guest", flat(unpack(full)) === flat(all) && flat(unpack(pack(some))) === flat({ p: undefined, ...some }), "the guest's cookie loses or changes an answer");
    need("guest", !/prisma\.|getAnthropic/.test(w.files["src/lib/teach/guest.ts"]), "the guest uses the database or the AI");
    const users = Object.entries(w.files).filter(([f, t]) => /teachUser|requireTeachUser/i.test(t) && f !== "src/lib/teach/guest.ts").map(([f]) => f).filter((f) => !/^src\/app\/(\(app\)\/(learn\/|layout\.tsx)|api\/teach\/)/.test(f)); need("guest", !users.length, `the guest can open ${users.join(", ")}`);
    for (const fn of ["profileOf", "saveProfile", "wordStates", "lessonStates", "recordResults", "recordExercise"]) need("guest", new RegExp(`function ${fn}\\([\\s\\S]{0,260}?isGuest\\(userId\\)`).test(store ?? ""), `${fn} goes to the database for a guest`);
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
const withClips = (b: Mod) => { const add = (t: Mod) => { t.audio = `c${Object.keys(b.audio).length}`; b.audio[t.audio] = { file: "x.mp3", text: t.text, seconds: 1, earCheck: "PASS" }; }; b.packVersion = "2026-12-23.1"; b.declared = ["测试"]; b.lessons = b.lessons.filter((l: Mod) => l.level === "A1"); for (const l of b.lessons) { [...l.words, ...l.grammar.flatMap((g: Mod) => g.examples), ...l.dialogues.flatMap((d: Mod) => d.lines), ...l.exercises.flatMap((e: Mod) => e.hear ?? []), ...l.speaking, l.talk.opening].forEach(add); } return b; };
const src = (w: World, f: string, a: string | RegExp, b: string) => { const t = w.files[f].replace(a, b); if (t === w.files[f]) throw new Error(`plant did not change ${f}`); w.files[f] = t; };
const R = "src/app/api/teach/[action]/route.ts";
const PLANTS: [string, string, (w: World) => void][] = [
  ["placement puts everybody at the start", "placement", (w) => { w.placement!.placementStep = () => ({ done: true, passed: 0, asked: 5 }); }],
  ["placement goes on after a failed level", "placement", (w) => { const f = w.placement!.placementStep; w.placement!.placementStep = (b: Mod[], p: Mod, a: Mod[]) => { const s = f(b, p, a); return !s.done ? s : a.length < b.length ? { done: false, level: "x", items: b.slice(a.length, a.length + 5) } : { ...s, asked: a.length }; }; }],
  ["a Level 2 learner is sent into lessons that do not exist", "placement", (w) => { w.product!.TEACH = { ...w.product!.TEACH, startAfter: () => "A2" }; }],
  ["placement passes a level with 3 of 5", "placement", (w) => { const f = w.placement!.placementStep; w.placement!.placementStep = (b: Mod[], p: Mod, a: Mod[]) => f(b, { ...p, passRight: 3 }, a); }],
  ["the placement key is sent to the browser", "placement", (w) => { w.product!.clientPlacement = (i: unknown) => i; }],
  ["the next step names a grammar point in English for everybody", "path", (w) => { const f = w.product!.focusOf; w.product = { ...w.product!, focusOf: (id: string) => { const t = f(id); return t && { en: t.en, "ur-Latn": t.en, ar: t.en }; } }; }],
  ["lessons in file order instead of path order", "path", (w) => { w.path!.nextStep = (all: Mod[]) => ({ kind: "LESSON", lesson: all[0], focus: [] }); }],
  ["weak words do not change the next lesson", "path", (w) => { w.path!.warmUp = () => []; }],
  ["every lesson is open at once", "path", (w) => { w.path!.isOpen = () => true; }],
  ["a placed learner cannot open the review", "path", (w) => { const f = w.path!.isOpen; w.path!.isOpen = (a: Mod[], s: string, l: Mod[], x: Mod) => f(a, s, l, x); }],
  ["the review is open to everybody", "path", (w) => { const f = w.path!.isOpen; w.path!.isOpen = (a: Mod[], s: string, l: Mod[], x: Mod, y?: boolean) => x.kind === "review" || f(a, s, l, x, y); }],
  ["a placed learner may open every unit", "path", (w) => { const f = w.path!.isOpen; w.path!.isOpen = (a: Mod[], s: string, l: Mod[], x: Mod, y?: boolean) => y || f(a, s, l, x, y); }],
  ["the API does not know who was placed", "path", (w) => src(w, R, "done, lesson, p.above)", "done, lesson)")],
  ["the offer sends a placed learner to Unit 1 again", "path", (w) => src(w, "src/teach/ui/Placement.tsx", "${home}/${end.offer.id}", "${home}")],
  ["a missed review question leads nowhere", "path", (w) => { const f = w.path!.nextStep; w.path!.nextStep = (a: Mod[], s: string, l: Mod[], ...r: unknown[]) => f(a, s, l.map((x) => ({ ...x, wrong: [] })), ...r); }],
  ["a review question leads to another unit", "path", (w) => { w.served.find((l) => l.kind === "review")!.exercises[0].back = [w.served[0].id]; }],
  ["the answer has no link to the unit", "path", (w) => src(w, R, "back: right ? [] : backTo(e), ", "")],
  ["the doctor's role is cut short for the AI", "scene", (w) => { const f = w.talk!.buildTalk; w.talk!.buildTalk = (c: unknown, l: Mod, ...r: unknown[]) => f(c, { ...l, talk: { ...l.talk, role: l.talk.role.slice(0, 300) } }, ...r); }],
  ["the doctor's scene without a way out", "scene", (w) => { const l = w.served.find((x) => /doctor/.test(x.talk.role))!; l.talk.role = "A kind doctor at a small clinic."; }],
  ["哪儿 is spoken by a voice that leaves the 儿 out", "scene", (w) => { const t = w.served.flatMap((x) => x.words).find((x) => x.text === "哪儿")!; w.clips!.find((c) => c.id === t.audio)!.lines[0].voice = w.product!.TEACH_VOICES.F1; }],
  ["the shop assistant opens with Mary's voice", "scene", (w) => { const l = w.served.find((x) => /shop assistant/.test(x.talk.role))!; w.clips!.find((c) => c.id === l.talk.opening.audio)!.lines[0].voice = w.product!.TEACH_VOICES.F1; }],
  ["Xiaoming without his own pitch", "scene", (w) => { for (const c of w.clips!) delete c.lines[0].pitch; }],
  ["the guest's cookie grows past 4 KB", "guest", (w) => { w.guest!.pack = (s: unknown) => JSON.stringify(s); w.guest!.unpack = (s: string) => JSON.parse(s); }],
  ["the guest's cookie forgets a miss", "guest", (w) => { const f = w.guest!.unpack; w.guest!.unpack = (s: string) => { const o = f(s); for (const x of Object.values(o.w) as number[][]) x[2] = 0; return o; }; }],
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
  ["a lesson with a word of a higher level", "words", (w) => { const b = withClips(good()); b.lessons[0].speaking[0].text = "我喝啤酒。"; w.bundle = b; w.clip = () => true; }],
  ["a lesson says a native speaker checked it", "honesty", (w) => { const b = withClips(good()); b.lessons[0].goal.en = "Reviewed by a native speaker."; w.bundle = b; w.clip = () => true; }],
  ["a page says teachers checked the lessons", "honesty", (w) => { w.files["src/app/page.tsx"] += '\nconst x = "Every lesson is checked by a Chinese teacher";'; }],
  ["the Arabic screen shows the old price", "honesty", (w) => { const S = w.strings!.STRINGS; w.strings!.STRINGS = { ...S, ar: { ...S.ar, pro: S.ar.pro.replace("15", "12") } }; }],
  ["another quality line", "honesty", (w) => { const S = w.strings!.STRINGS; w.strings!.STRINGS = { ...S, en: { ...S.en, quality: "Verified lessons" } }; }],
  ["the guest exists in production", "guest", (w) => { w.guest!.guestsAllowed = () => true; }],
  ["the finished mark is counted as a right answer", "guest", (w) => { w.guest!.lessonRows = (l: Record<string, Record<string, 0 | 1>>) => Object.entries(l).map(([lessonId, answers]) => ({ lessonId, answers, done: "" in answers })) as never; }],
  ["the guest can open the practice pages", "guest", (w) => { w.files["src/app/(app)/practice/page.tsx"] += "\nrequireTeachUser();"; }],
  ["a guest answer is written to the database", "guest", (w) => src(w, "src/lib/teach/store.ts", "if (isGuest(userId)) return guest.exercise", "if (false) return guest.exercise")],
  ["a verify date that does not exist", "content", (w) => { const b = withClips(good()); b.lessons[0].provenance.verifiedOn = "2026-02-31"; w.bundle = b; w.clip = () => true; }],
  ["a placement message is missing", "content", (w) => { const b = withClips(good()); b.placementPolicy.results.pop(); w.bundle = b; w.clip = () => true; }],
  ["the engine names one language", "engine", (w) => { w.files[`${E}/talk.ts`] += "\n// Mandarin only"; }],
  ["the engine imports product code", "engine", (w) => { w.files[`${E}/cap.ts`] += '\nimport { prisma } from "@/lib/prisma";'; }],
];
let blind = 0;
{ const w = await world(); w.bundle = withClips(good()); w.clip = () => true; const e = await check(w); if (e.length) { blind++; console.log(`BLIND control: a complete verified bundle is refused: ${e[0]}`); } }
for (const [name, part, plant] of PLANTS) { const w = await world(); plant(w); const e = await check(w), hit = e.find((x) => x.startsWith(`${part}:`)); if (!hit) { blind++; console.log(`BLIND ${name}`); } else if (process.argv.includes("--show")) console.log(`caught: ${name} → ${hit}`); }
console.log(blind ? `TEACHER --red: FAIL, ${blind} not caught` : `TEACHER --red: all ${PLANTS.length} planted faults caught, and a complete bundle passes`);
process.exit(blind ? 1 : 0);
