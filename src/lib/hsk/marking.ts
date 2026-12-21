// Deterministic marking for objective HSK items, against the SERVER-held key. The client sends only its response.
// Malformed responses score 0 (never throw), so a crafted request cannot crash the route or earn a point.
// Proved by scripts/tests/marking.test.mts (known-correct, known-wrong, boundary and malformed cases).

import type { Answer } from "./types";

export interface Marked {
  points: number;
  maxPoints: number;
  correct: boolean;
}

/** CHAR_FILL normalisation, the ONE rule: Unicode NFC, drop all whitespace, drop trailing sentence punctuation (full- or
 *  half-width). Nothing else: a different character is a different answer, and pinyin is never accepted for a character. */
export function normaliseChars(s: string): string {
  return s.normalize("NFC").replace(/\s+/gu, "").replace(/[。．.！!？?，,、；;：:]+$/u, "");
}

const isInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);

export function mark(answer: Answer, response: unknown): Marked {
  switch (answer.type) {
    case "MCQ_SINGLE":
    case "TRUE_FALSE": {
      const ok = isInt(response) && response === answer.correctIndex;
      return { points: ok ? 1 : 0, maxPoints: 1, correct: ok };
    }
    case "ORDERING": {
      const ok =
        Array.isArray(response) &&
        response.length === answer.order.length &&
        response.every((v, i) => isInt(v) && v === answer.order[i]);
      return { points: ok ? 1 : 0, maxPoints: 1, correct: ok };
    }
    case "CHAR_FILL": {
      const ok = typeof response === "string" && response.length <= 200 &&
        answer.accepted.some((a) => normaliseChars(a) === normaliseChars(response) && normaliseChars(response).length > 0);
      return { points: ok ? 1 : 0, maxPoints: 1, correct: ok };
    }
    case "MATCHING": {
      // One point per correct pair. The response is an array of [left, right]; duplicates of a left index count once (the first).
      const max = answer.pairs.length;
      if (!Array.isArray(response)) return { points: 0, maxPoints: max, correct: false };
      const key = new Map(answer.pairs.map(([l, r]) => [l, r]));
      const seen = new Set<number>();
      let pts = 0;
      for (const p of response.slice(0, 50)) {
        if (!Array.isArray(p) || p.length !== 2 || !isInt(p[0]) || !isInt(p[1]) || seen.has(p[0])) continue;
        seen.add(p[0]);
        if (key.get(p[0]) === p[1]) pts++;
      }
      return { points: pts, maxPoints: max, correct: pts === max };
    }
  }
}
