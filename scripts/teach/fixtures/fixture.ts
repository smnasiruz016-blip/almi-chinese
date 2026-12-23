// FIXTURE: TEST MATERIAL FOR THE TEACHER'S GATE AND LOCAL SCREEN CHECKS. NOT learner content, never imported by src/, never served.
// Every sentence is the word 测试 ("test") with a number, and every explanation says FIXTURE, so the gate refuses it in a real bundle.
import { type Cefr, type Explain, type Lesson, type PlacementItem, type Target, type TeachBundle } from "../../../src/teach/engine/types";

const N = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"], P = ["yī", "èr", "sān", "sì", "wǔ", "liù", "qī", "bā", "jiǔ", "shí"];
const ex = (s: string): Explain => ({ en: `FIXTURE ${s}`, "ur-Latn": `FIXTURE namoona ${s}`, ar: `FIXTURE نص تجريبي ${s}` });
const t = (i: number, extra = ""): Target => ({ text: `测试${N[i % 10]}${extra}`, reading: `cèshì ${P[i % 10]}` });
const g = (i: number, extra = "") => ({ ...t(i, extra), gloss: ex(`meaning ${i + 1}`) });
const LEVELS = ["HSK1", "HSK2", "HSK3"];
const provenance = { author: "fixture-writer", verifiedBy: "fixture-checker", verifiedOn: "2026-12-23" };

const placement = (level: string): PlacementItem[] => [0, 1, 2, 3, 4].map((i) => ({ id: `fx-${level.toLowerCase()}-p${i + 1}`, level, prompt: ex(`${level} question ${i + 1}: choose number ${i + 1}`), show: t(i), options: [t(i), t(i + 1), t(i + 2)].map((_, k) => t(i + ((k - (i % 3) + 3) % 3))), correct: i % 3, provenance }));

const lesson = (level: Cefr, order: number): Lesson => {
  const id = `fx-${level.toLowerCase()}-${order}`, w = (i: number) => `${id}-w${i}`, gr = `${id}-g1`;
  const base = (k: number, tests: string[]) => ({ id: `${id}-e${k}`, tests, prompt: ex(`exercise ${k}`), why: ex(`reason ${k}`) });
  return {
    id, level, order, title: ex(`lesson ${level} ${order}`), goal: ex("goal"), provenance,
    words: [0, 1, 2, 3, 4].map((i) => ({ id: w(i + 1), ...g(i) })),
    grammar: [{ id: gr, title: ex(`grammar ${level} ${order}`), explain: ex("a long explanation that has to wrap on a narrow phone screen without making the page wider than the phone"), examples: [g(5), g(6)] }],
    notes: [{ title: ex("note"), text: ex("culture note with 测试 inside the sentence") }],
    dialogues: [1, 2].map((d) => ({ title: ex(`dialogue ${d}`), lines: [0, 1, 2, 3].map((i) => ({ ...g(i), speaker: i % 2 ? "B" : "A", voice: i % 2 ? "M1" : "F1" })) })),
    exercises: [
      { ...base(1, [w(1)]), type: "CHOICE", show: t(0), options: [t(1), t(0), t(2)], correct: 1 },
      { ...base(2, [w(2)]), type: "CHOICE", options: [t(1), t(3), t(2)], correct: 0 },
      { ...base(3, [gr]), type: "ORDER", pieces: [{ text: "三", reading: "sān" }, { text: "测试", reading: "cèshì" }], order: [1, 0] },
      { ...base(4, [gr]), type: "CHOICE", hear: [{ ...t(9), voice: "F1" }, { ...t(8), voice: "M1" }], options: [{ say: ex("no") }, { say: ex("maybe") }, { say: ex("yes") }], correct: 2 },
      { ...base(5, [w(4)]), type: "FILL", accepted: ["测试四"] },
      { ...base(6, [w(5)]), type: "CHOICE", options: [{ reading: "cèshì" }, { reading: "céshì" }, { reading: "cēshì" }], correct: 2 },
    ],
    speaking: [g(0), g(1), g(2)],
    talk: { scene: ex("scene"), role: "FIXTURE tester", opening: g(0), aims: ["FIXTURE aim"] },
  };
};

/** Three levels of placement and lessons: enough to walk every path of the engine. */
export const fixture = (): TeachBundle => ({
  packVersion: "fixture", importedAt: "2026-12-23", examLevels: {}, audio: {},
  placementPolicy: { levels: LEVELS, perLevel: 5, passRight: 4, results: [0, 1, 2, 3].map((n) => ex(`${n} levels passed`)), offerReview: ex("offer") },
  placement: LEVELS.flatMap(placement),
  lessons: [lesson("A1", 1), lesson("A1", 2), lesson("A2", 1), lesson("B1", 1)],
});
