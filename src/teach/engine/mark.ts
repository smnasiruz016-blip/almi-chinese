// MARKING · on the server, against the bundle's key. A malformed answer is wrong; it never throws.
import type { Exercise } from "./types";

/** One rule: NFC, no spaces, no sentence punctuation at the end, case ignored. A different character is a different answer.
 *  `spaced` (a language with spaces between words): one space stays between words, so "Iam" is not "I am"; a curly apostrophe is a straight one. */
export const plain = (s: string, spaced = false) => spaced
  ? s.normalize("NFC").replace(/[\u2018\u2019\u02BC\u0060\u00B4]/gu, "'").replace(/\s+/gu, " ").trim().replace(/[\p{P}\s]+$/u, "").toLowerCase()
  : s.normalize("NFC").replace(/\s+/gu, "").replace(/[\p{P}]+$/u, "").toLowerCase();

/** The sentence that ordered pieces make. */
export const joined = (texts: string[], spaced = false) => texts.join(spaced ? " " : "");

export function markExercise(e: Exercise, r: unknown, spaced = false): boolean {
  if (e.type === "CHOICE") return typeof r === "number" && Number.isInteger(r) && r === e.correct;
  if (e.type === "ORDER") {
    if (!Array.isArray(r) || r.length !== e.order.length || new Set(r).size !== r.length || !r.every((v) => Number.isInteger(v) && v >= 0 && v < e.pieces.length)) return false;
    // two pieces with the same text may be swapped: the sentence is what counts
    return r.every((v, i) => e.pieces[v as number].text === e.pieces[e.order[i]].text);
  }
  return typeof r === "string" && r.length <= 200 && plain(r, spaced).length > 0 && e.accepted.some((a) => plain(a, spaced) === plain(r, spaced));
}

/** Speaking: which characters (`spaced`: which words) of the sentence the browser's speech recognition heard, in order (longest common subsequence). */
export function heardMarks(want: string, heard: string, spaced = false): { ch: string; ok: boolean }[] {
  const cut = (s: string) => (spaced ? s.split(/\s+/u).filter((w) => /[^\p{P}]/u.test(w)) : [...s].filter((c) => !/[\p{P}\s]/u.test(c)));
  const a = cut(want), b = cut(heard).slice(0, 400), low = (s: string) => (spaced ? s.normalize("NFC").replace(/\p{P}/gu, "") : s).toLowerCase();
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
