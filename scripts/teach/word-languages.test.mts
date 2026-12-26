// THE ENGINE FOR LANGUAGES WITH SPACES BETWEEN WORDS (TeachConfig.spaced), and the proof that a language without them is untouched.
// Two halves: (1) on every served exercise and sentence the engine still gives what the rule before this change gave (that rule is written
// out here again, so a later edit cannot move both); (2) the new rules, each with a planted fault that must be caught.
// The sentences here are test material and are never served. Run: npx tsx scripts/teach/word-languages.test.mts [--red]
import { createElement as h } from "react";
import { renderToStaticMarkup as html } from "react-dom/server";
import { LESSONS, TARGET_STYLE, TEACH, clientPlacement } from "../../src/lib/teach/product";
import * as mark from "../../src/teach/engine/mark";
import * as path from "../../src/teach/engine/path";
import * as placement from "../../src/teach/engine/placement";
import { validateTeach } from "../../src/teach/engine/validate";
import type { Exercise, Explain, Lesson, PlacementItem, PlacementPolicy, TeachBundle } from "../../src/teach/engine/types";
import * as parts from "../../src/teach/ui/parts";

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const e = (s: string): Explain => ({ en: s, "ur-Latn": `namoona ${s}`, ar: `نموذج ${s}` });
const world = () => ({ ...mark, ...path, ...placement, ...parts });
type World = ReturnType<typeof world>;

function check(w: World): string[] {
  const bad: string[] = [], need = (ok: unknown, m: string) => { if (!ok) bad.push(m); };

  // 1 · no spaces between words: nothing changed
  need(!TEACH.spaced && !TARGET_STYLE_SPACED(), "this product's language is marked as one with spaces");
  const oldPlain = (s: string) => s.normalize("NFC").replace(/\s+/gu, "").replace(/[\p{P}]+$/u, "").toLowerCase();
  for (const l of LESSONS.lessons) for (const x of l.exercises) {
    if (x.type === "FILL") for (const a of x.accepted) for (const r of [a, ` ${[...a].join(" ")}。`, `${a}x`]) need(w.markExercise(x, r, TEACH.spaced) === x.accepted.some((b) => oldPlain(b) === oldPlain(r)), `${x.id}: "${r}" is marked by another rule than before`);
    if (x.type === "ORDER") need(w.joined(x.order.map((i) => x.pieces[i].text), TEACH.spaced) === x.order.map((i) => x.pieces[i].text).join(""), `${x.id}: the pieces are joined in another way than before`);
  }
  for (const l of LESSONS.lessons) for (const t of l.speaking) { const m = w.heardMarks(t.text, t.text.slice(1), TEACH.spaced); need(m.map((x) => x.ch).join("") === [...t.text].filter((c) => !/[\p{P}\s]/u.test(c)).join("") && m.some((x) => !x.ok), `${t.text}: speaking is not compared sign by sign any more`); }
  need(LESSONS.lessons.every((l) => l.order > 0) && !LESSONS.placementPolicy?.starter && LESSONS.placement.every((i) => !("hear" in clientPlacement(i))), "the served pack uses the new parts");

  // 2 · spaces between words
  const fill = (accepted: string[]): Exercise => ({ id: "f", tests: [], prompt: e("p"), why: e("w"), type: "FILL", accepted }), ok = (a: string[], r: string) => w.markExercise(fill(a), r, true);
  need(ok(["I am"], " i  AM. ") && ok(["I'm"], "I’m") && ok(["’s"], "'s") && ok(["a bit"], "a bit"), "a right typed answer is marked wrong");
  need(!ok(["I am"], "Iam") && !ok(["a bit"], "abit") && !ok(["I am"], "I an") && !ok(["it's"], "its") && !ok(["does not"], "..."), "a wrong typed answer is marked right");
  need(w.joined(["How", "do", "you spell", "it?"], true) === "How do you spell it?", "ordered words are shown without spaces");
  const heard = w.heardMarks("Hello! I'm from Lahore.", "hello I’m Lahore", true); need(heard.map((x) => `${x.ch}${+x.ok}`).join(" ") === "Hello!1 I'm1 from0 Lahore.1", `speaking is not compared word by word: ${heard.map((x) => `${x.ch}${+x.ok}`).join(" ")}`);

  // the starter lesson: open to everybody, never forced
  const L = (id: string, order: number, kind?: "review"): Lesson => ({ id, level: "A1", order, kind, title: e(id), goal: e("g"), words: [], grammar: [], dialogues: [], exercises: [], speaking: [], talk: { scene: e("s"), role: "r", opening: { text: "x" }, aims: ["a"] }, provenance: { author: "a", verifiedBy: "b", verifiedOn: "2026-12-24" } });
  const all = [L("zero", 0), L("one", 1), L("two", 2)], did = (...ids: string[]) => ids.map((lessonId) => ({ lessonId, done: true, right: 1, total: 1 })), step = (d: string[]) => { const n = w.nextStep(all, "A1", did(...d), [], 9); return n.kind === "LESSON" ? n.lesson.id : n.kind; };
  need(step([]) === "one" && step(["one"]) === "two" && step(["zero"]) === "one" && step(["one", "two"]) === "FINISHED", "the starter lesson is forced on a learner, or counted as a missing one");
  need(w.isOpen(all, "A1", [], all[0]) && w.isOpen(all, "A1", did("one"), all[0]) && w.isOpen(all, "A1", [], all[1]) && !w.isOpen(all, "A1", did("zero"), all[2]), "the starter lesson is shut, or it opens or shuts other lessons");
  const item = (id: string): PlacementItem => ({ id, level: "A1", prompt: e("p"), options: [{ text: "a" }, { text: "b" }, { text: "c" }], correct: 1, provenance: L("x", 1).provenance }), bank = [item("q1"), item("q2")];
  const pol: PlacementPolicy = { levels: ["A1"], perLevel: 2, passRight: 1, results: [e("0"), e("1")], offerReview: e("o"), starter: { item: "q1", lesson: "zero", message: e("m"), offer: e("b") } }, first = (c: number | null, p = pol) => w.starterFor(bank, p, [{ id: "q1", choice: c }, { id: "q2", choice: 1 }]);
  need(first(0)?.lesson === "zero" && first(null)?.lesson === "zero" && !first(1) && !first(0, { ...pol, starter: undefined }), "the starter lesson is offered to the wrong learner");

  // a listening question in the placement test
  const T = { ...TEACH, checkTarget: () => [] }, b = (more: Partial<PlacementItem>, p: PlacementPolicy = { ...pol, starter: undefined }, lessons: Lesson[] = []) => validateTeach({ packVersion: "2026-12-24.1", importedAt: "2026-12-26", examLevels: {}, placementPolicy: p, placement: [{ ...bank[0], ...more }, { ...bank[1], correct: 0 }], lessons, audio: {} } as TeachBundle, T, { needAudio: true });
  const voice = TEACH.voices[0]; need(b({}).length === 0, `the test bank is broken: ${b({})[0]}`);
  need(b({ hear: [{ text: "x", voice, audio: "c" }], plays: 2 }).some((x) => /not rendered/.test(x)) && b({ hear: [{ text: "x", voice: "nobody" }] }).some((x) => /is not one of/.test(x)) && b({ plays: 2 }).some((x) => /plays needs a clip/.test(x)) && b({ hear: [] }).some((x) => /nothing to hear/.test(x)), "a listening question without a checked clip or a known voice is accepted");
  need(b({}, pol).some((x) => /no starter lesson/.test(x)), "a starter lesson that does not exist is accepted");

  // what the learner reads
  const tc = { langTag: "xx", textClass: "w", readingClass: "r", script: "[A-Za-z]", scriptIn: ["ar"] as const, spaced: true }, show = (ui: "en" | "ur-Latn" | "ar") => html(h(w.T, { t: { text: "tea", gloss: { en: "tea", "ur-Latn": "chai", ar: "شاي" } }, tc, ui, gloss: true }));
  need((show("en").match(/tea/g) ?? []).length === 1 && /chai/.test(show("ur-Latn")) && /شاي/.test(show("ar")), "a word is shown twice where its meaning is the word itself, or a meaning is lost");
  const line = (ui: "ur-Latn" | "ar") => html(h(w.Say, { e: { en: "", "ur-Latn": "tea yani chai", ar: "كلمة tea" }, ui, tc })); need(!/<bdi/.test(line("ur-Latn")) && /<bdi dir="ltr" lang="xx" class="w">tea<\/bdi>/.test(line("ar")), "the taught words are marked in a script they share with the explanation, or not marked in Arabic");
  need(/<bdi>2<\/bdi>/.test(html(h(w.Listen, { t: { audio: "a.mp3", text: "1" }, ui: "en", plays: 2 }))) && !/<bdi>/.test(html(h(w.Listen, { t: { audio: "a.mp3", text: "1" }, ui: "en" }))), "the number of plays is not shown, or shown where there is no limit");
  return bad;
}
/** The screens get the same answer as the marking. */
const TARGET_STYLE_SPACED = () => (TARGET_STYLE as { spaced?: boolean }).spaced ?? false;

const found = check(world());
found.slice(0, 20).forEach((x) => console.log(`FAIL ${x}`));
if (found.length || !process.argv.includes("--red")) { console.log(found.length ? `WORD LANGUAGES: FAIL (${found.length})` : "WORD LANGUAGES: PASS, this product's language works as before and languages with spaces have their own rules"); process.exit(found.length ? 1 : 0); }

const PLANTS: [string, (w: Any) => void][] = [
  ["the rule with spaces is used for everybody", (w) => { const f = w.markExercise; w.markExercise = (x: Exercise, r: unknown) => f(x, r, true); }],
  ["the rule without spaces is used for everybody", (w) => { const f = w.markExercise; w.markExercise = (x: Exercise, r: unknown) => f(x, r, false); }],
  ["pieces are always joined with a space", (w) => { w.joined = (t: string[]) => t.join(" "); }],
  ["pieces are never joined with a space", (w) => { w.joined = (t: string[]) => t.join(""); }],
  ["speaking is always compared by letters", (w) => { const f = w.heardMarks; w.heardMarks = (a: string, b: string) => f(a, b, false); }],
  ["speaking is always compared by words", (w) => { const f = w.heardMarks; w.heardMarks = (a: string, b: string) => f(a, b, true); }],
  ["the starter lesson comes first for everybody", (w) => { const f = w.nextStep; w.nextStep = (a: Lesson[], ...r: Any[]) => f(a.map((l) => ({ ...l, order: l.order + 1 })), ...r); }],
  ["the starter lesson is shut", (w) => { const f = w.isOpen; w.isOpen = (a: Lesson[], s: string, l: Any[], x: Lesson) => x.order > 0 && f(a, s, l, x); }],
  ["the starter lesson is offered to everybody", (w) => { w.starterFor = (_: unknown, p: PlacementPolicy) => p.starter ?? null; }],
  ["the starter lesson is offered to nobody", (w) => { w.starterFor = () => null; }],
  ["a word is shown twice", (w) => { w.T = ({ t, ui }: Any) => h("p", null, t.text, " ", t.gloss[ui]); }],
  ["taught words are marked in every language", (w) => { const f = w.Say; w.Say = (p: Any) => f({ ...p, tc: { ...p.tc, scriptIn: undefined } }); }],
];
let blind = 0;
for (const [name, plant] of PLANTS) { const w = world(); plant(w); if (!check(w).length) { blind++; console.log(`BLIND ${name}`); } }
console.log(blind ? `WORD LANGUAGES --red: FAIL, ${blind} not caught` : `WORD LANGUAGES --red: all ${PLANTS.length} planted faults caught`);
process.exit(blind ? 1 : 0);
