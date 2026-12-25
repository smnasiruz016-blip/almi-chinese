// ORDER QUESTIONS HAVE ONE ANSWER. Every arrangement of every ORDER question goes through the app's own marking: exactly one sentence may
// be accepted, and it must be the key. Eva (native speaker, 24 Dec 2026) found three questions whose other order is also said in casual
// Chinese (几点现在 · 几号今天 · 怎么去大学，请问): those piece sets are refused by name, so an older pack cannot bring them back.
// What a machine cannot judge is whether another order is good Chinese: that stays with the pack's reviewers (EVA_FIXES_2026-12-26.md).
//   npx tsx scripts/teach/order-check.mts [--list] [--red]
import { readFileSync } from "node:fs";
import { markExercise } from "../../src/teach/engine/mark";
import type { Exercise, TeachBundle } from "../../src/teach/engine/types";

type Order = Extract<Exercise, { type: "ORDER" }>;
const TWO_ANSWERS = [["现在", "点", "几"], ["几", "今天", "号"], ["怎么去", "大学", "请问"], ["怎么", "去大学", "请问"]].map((x) => [...x].sort().join("|"));
const perms = (n: number): number[][] => (n === 0 ? [[]] : perms(n - 1).flatMap((p) => Array.from({ length: n }, (_, i) => [...p.slice(0, i), n - 1, ...p.slice(i)])));
const say = (e: Order, o: number[]) => o.map((i) => e.pieces[i].text).join("");

function check(all: Order[], mark = markExercise) {
  const errs: string[] = []; let tried = 0;
  for (const e of all) {
    const key = say(e, e.order), ok = new Set<string>();
    for (const p of perms(e.pieces.length)) { tried++; if (mark(e, p)) ok.add(say(e, p)); }
    if (ok.size !== 1 || !ok.has(key)) errs.push(`${e.id}: ${ok.size} accepted sentences (${[...ok].join(" / ") || "none"}), the key is ${key}`);
    if (TWO_ANSWERS.includes(e.pieces.map((p) => p.text).sort().join("|"))) errs.push(`${e.id}: a native speaker accepts two orders of these pieces (${key})`);
  }
  return { errs, tried };
}

const bundle = JSON.parse(readFileSync("src/data/teach/bundle.json", "utf8")) as TeachBundle;
const items = bundle.lessons.flatMap((l) => l.exercises).filter((e): e is Order & typeof e => e.type === "ORDER");
if (process.argv.includes("--list")) for (const e of items) console.log(e.id, "|", e.prompt.en, "|", say(e, e.order), "|", e.pieces.map((p) => p.text).join(" / "));
if (process.argv.includes("--red")) {
  const first = items[0], piece = (text: string) => ({ ...first.pieces[0], text });
  const plants: [string, () => string[]][] = [
    ["the marking accepts any order", () => check(items, () => true).errs],
    ["the marking accepts nothing", () => check(items, () => false).errs],
    ["the question 几点现在 comes back", () => check([{ ...first, pieces: ["现在", "点", "几"].map(piece), order: [0, 2, 1] }]).errs],
    ["the question 几号今天 comes back", () => check([{ ...first, pieces: ["几", "今天", "号"].map(piece), order: [1, 0, 2] }]).errs],
    ["请问 without its comma comes back", () => { const e = items.find((x) => x.pieces.some((p) => p.text === "请问，"))!; return check([{ ...e, pieces: e.pieces.map((p) => ({ ...p, text: p.text.replace("，", "") })) }]).errs; }],
  ];
  const blind = plants.filter(([, f]) => !f().length).map(([n]) => n);
  console.log(blind.length ? `ORDER CHECK --red: BLIND to ${blind.join("; ")}` : `ORDER CHECK --red: ${plants.length}/${plants.length} planted faults caught`);
  process.exit(blind.length ? 1 : 0);
}
const { errs, tried } = check(items);
if (!items.length && bundle.packVersion !== null) errs.push("no ORDER question found: the check saw nothing");
for (const e of errs) console.error(`FAIL ${e}`);
console.log(errs.length ? `ORDER CHECK FAIL (${errs.length})` : `ORDER CHECK PASS (${items.length} questions, ${tried} arrangements, one accepted sentence each)`);
process.exit(errs.length ? 1 : 0);
