// PLACEMENT · an adaptive test over CEFR levels. It starts at A1 and goes up while the learner passes; it stops at the first level
// failed, or after the highest level that has enough questions. The learner starts at the first level NOT yet passed.
// Pure: the server calls next() with every answer so far, so nobody can jump a level by editing one request.
import { CEFR, type Cefr, type PlacementItem } from "./types";

export const PER_LEVEL = 5;
export const PASS_RIGHT = 4;

export type PlacementAnswer = { id: string; choice: number | null };
export type PlacementStep =
  | { done: false; level: Cefr; items: PlacementItem[] }
  | { done: true; start: Cefr; passed: Cefr[]; right: number; asked: number };

/** The levels a placement can test: only those with a full set of questions, without a gap from A1 up. */
export function testableLevels(bank: PlacementItem[]): Cefr[] {
  const out: Cefr[] = [];
  for (const l of CEFR) { if (bank.filter((i) => i.level === l).length < PER_LEVEL) break; out.push(l); }
  return out;
}
export const blockFor = (bank: PlacementItem[], level: Cefr) => bank.filter((i) => i.level === level).slice(0, PER_LEVEL);

export function placementStep(bank: PlacementItem[], answers: PlacementAnswer[]): PlacementStep {
  const levels = testableLevels(bank), given = new Map<string, number | null>();
  for (const a of answers) if (!given.has(a.id)) given.set(a.id, a.choice); // the first answer counts
  const passed: Cefr[] = []; let right = 0, asked = 0;
  for (const level of levels) {
    const block = blockFor(bank, level);
    if (!block.every((i) => given.has(i.id))) return { done: false, level, items: block };
    const ok = block.filter((i) => given.get(i.id) === i.correct).length;
    right += ok; asked += block.length;
    if (ok < PASS_RIGHT) return { done: true, start: level, passed, right, asked };
    passed.push(level);
  }
  // every tested level passed: start at the next level, or stay at the last one there is
  const next = CEFR[Math.min(passed.length, CEFR.length - 1)];
  return { done: true, start: next, passed, right, asked };
}
