// MARKING · on the server, against the bundle's key. A malformed answer is wrong; it never throws.
import type { Exercise } from "./types";

/** One rule: NFC, no spaces, no sentence punctuation at the end, case ignored. A different character is a different answer. */
export const plain = (s: string) => s.normalize("NFC").replace(/\s+/gu, "").replace(/[\p{P}]+$/u, "").toLowerCase();

export function markExercise(e: Exercise, r: unknown): boolean {
  if (e.type === "CHOICE") return typeof r === "number" && Number.isInteger(r) && r === e.correct;
  if (e.type === "ORDER") {
    if (!Array.isArray(r) || r.length !== e.order.length || new Set(r).size !== r.length || !r.every((v) => Number.isInteger(v) && v >= 0 && v < e.pieces.length)) return false;
    // two pieces with the same text may be swapped: the sentence is what counts
    return r.every((v, i) => e.pieces[v as number].text === e.pieces[e.order[i]].text);
  }
  return typeof r === "string" && r.length <= 200 && plain(r).length > 0 && e.accepted.some((a) => plain(a) === plain(r));
}

/** Speaking: which characters of the sentence the browser's speech recognition heard, in order (longest common subsequence). */
export function heardMarks(want: string, heard: string): { ch: string; ok: boolean }[] {
  const a = [...want].filter((c) => !/[\p{P}\s]/u.test(c)), b = [...heard].filter((c) => !/[\p{P}\s]/u.test(c)).slice(0, 400), low = (s: string) => s.toLowerCase();
  const L = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = low(a[i]) === low(b[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out: { ch: string; ok: boolean }[] = [];
  for (let i = 0, j = 0; i < a.length; i++) {
    while (j < b.length && low(a[i]) !== low(b[j]) && L[i][j + 1] >= L[i + 1][j]) j++;
    const ok = j < b.length && low(a[i]) === low(b[j]); if (ok) j++;
    out.push({ ch: a[i], ok });
  }
  return out;
}
