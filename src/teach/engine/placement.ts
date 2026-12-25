// PLACEMENT · an adaptive test over the levels the PACK names (its policy). It starts at the first level and goes up while the learner
// passes; it stops at the first level failed, or after the last one. The result is how many levels were passed, nothing more: which
// message is shown and where the learner starts follow from that, and no other scale is derived from it.
// Pure: the server calls it with every answer so far, so nobody can jump a level by editing one request.
import type { PlacementItem, PlacementPolicy } from "./types";

export type PlacementAnswer = { id: string; choice: number | null };
export type PlacementStep =
  | { done: false; level: string; items: PlacementItem[] }
  | { done: true; passed: number; right: number; asked: number };

export const blockFor = (bank: PlacementItem[], policy: PlacementPolicy, level: string) => bank.filter((i) => i.level === level).slice(0, policy.perLevel);

export function placementStep(bank: PlacementItem[], policy: PlacementPolicy, answers: PlacementAnswer[]): PlacementStep {
  const given = new Map<string, number | null>();
  for (const a of answers) if (!given.has(a.id)) given.set(a.id, a.choice); // the first answer counts
  let passed = 0, right = 0, asked = 0;
  for (const level of policy.levels) {
    const block = blockFor(bank, policy, level);
    if (!block.every((i) => given.has(i.id))) return { done: false, level, items: block };
    const ok = block.filter((i) => given.get(i.id) === i.correct).length;
    right += ok; asked += block.length;
    if (ok < policy.passRight) break;
    passed++;
  }
  return { done: true, passed, right, asked };
}

/** The starter lesson, when the learner did not answer its question right (the first answer counts, as above). */
export function starterFor(bank: PlacementItem[], policy: PlacementPolicy, answers: PlacementAnswer[]): PlacementPolicy["starter"] | null {
  const s = policy.starter, q = s && bank.find((i) => i.id === s.item), a = q && answers.find((x) => x.id === q.id);
  return s && q && a && a.choice !== q.correct ? s : null;
}

/** How a placement result is kept in the learner's profile while there are no lessons at that level yet. */
export const PLACED = "PLACED:";
export const placedCode = (passed: number) => `${PLACED}${passed}`;
export function placedFrom(code: string | null | undefined, policy: PlacementPolicy | null): number | null {
  const n = code?.startsWith(PLACED) ? Number(code.slice(PLACED.length)) : NaN;
  return policy && Number.isInteger(n) && n >= 0 && n < policy.results.length ? n : null;
}
