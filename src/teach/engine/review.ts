// REVIEW OF WEAK WORDS · spaced repetition in boxes. Right: one box up, longer wait. Wrong: back to box 0, due today, one more miss.
// A right answer also takes one miss off, so a word stops being weak once it is known. `dueDay` is a day number (UTC).
import type { WordState } from "./types";

export const WAIT_DAYS = [0, 1, 3, 7, 16, 35, 90];
export const dayNumber = (ms: number) => Math.floor(ms / 86_400_000);
export const newWord = (id: string, today: number): WordState => ({ id, box: 1, dueDay: today + WAIT_DAYS[1], misses: 0 });

export function answered(w: WordState, right: boolean, today: number): WordState {
  if (!right) return { ...w, box: 0, dueDay: today, misses: Math.min(w.misses + 1, 4) };
  const box = Math.min(w.box + 1, WAIT_DAYS.length - 1);
  return { ...w, box, dueDay: today + WAIT_DAYS[box], misses: Math.max(w.misses - 1, 0) };
}
