// The seven HSK 3.0 practice levels and what each one practises. Exam shapes come from ./facts (CTI, read 21 Dec 2026).
//
// Why seven and not nine: CTI runs HSK 1 to 6 as six separate tests and HSK 7-9 as ONE paper whose result is a band
// (Below 7, 7, 8 or 9). A learner cannot sit "HSK 8" on its own, so the product must not offer it as a separate test.
//
// Which skills each level practises follows CTI's own papers:
//   HSK 1           listening, reading                       (no writing paper; CTI HSK/1)
//   HSK 2           listening, reading, writing              (CTI HSK/2)
//   HSK 3 to 6      + speaking, the separate HSK Speaking Test (CTI HSKK/1-4)
//   HSK 7-9         listening, reading, writing, translation, speaking (CTI HSK/7-9)
// Character writing (stroke order) is offered at every level that has a writing paper (2 to 7-9). It is practice for writing
// characters, not a claim about how CTI marks handwriting: which formats are handwritten was NOT confirmed.

import { LEVEL_FACTS, type LevelFacts } from "./facts";

export type HskLevel = "HSK1" | "HSK2" | "HSK3" | "HSK4" | "HSK5" | "HSK6" | "HSK7_9";
export type HskSkill = "LISTENING" | "READING" | "WRITING" | "SPEAKING" | "TRANSLATION";

export interface LevelMeta {
  level: HskLevel;
  slug: string; // URL segment
  name: string; // "HSK 3", "HSK 7-9"
  skills: HskSkill[];
  characters: boolean; // stroke-order practice offered
  facts: LevelFacts;
}

const mk = (level: HskLevel, slug: string, name: string, skills: HskSkill[], characters: boolean): LevelMeta => ({
  level, slug, name, skills, characters, facts: LEVEL_FACTS[level],
});

export const LEVELS: LevelMeta[] = [
  mk("HSK1", "hsk-1", "HSK 1", ["LISTENING", "READING"], false),
  mk("HSK2", "hsk-2", "HSK 2", ["LISTENING", "READING", "WRITING"], true),
  mk("HSK3", "hsk-3", "HSK 3", ["LISTENING", "READING", "WRITING", "SPEAKING"], true),
  mk("HSK4", "hsk-4", "HSK 4", ["LISTENING", "READING", "WRITING", "SPEAKING"], true),
  mk("HSK5", "hsk-5", "HSK 5", ["LISTENING", "READING", "WRITING", "SPEAKING"], true),
  mk("HSK6", "hsk-6", "HSK 6", ["LISTENING", "READING", "WRITING", "SPEAKING"], true),
  mk("HSK7_9", "hsk-7-9", "HSK 7-9", ["LISTENING", "READING", "WRITING", "TRANSLATION", "SPEAKING"], true),
];

export const SKILL_LABEL: Record<HskSkill, string> = {
  LISTENING: "Listening",
  READING: "Reading",
  WRITING: "Writing",
  SPEAKING: "Speaking",
  TRANSLATION: "Translation",
};

export const SKILL_ZH: Record<HskSkill, string> = {
  LISTENING: "听力",
  READING: "阅读",
  WRITING: "书写",
  SPEAKING: "口语",
  TRANSLATION: "翻译",
};

export const skillSlug = (s: HskSkill) => s.toLowerCase();
export const skillFromSlug = (s: string): HskSkill | null =>
  (["LISTENING", "READING", "WRITING", "SPEAKING", "TRANSLATION"] as HskSkill[]).find((k) => k.toLowerCase() === s) ?? null;

export const levelBySlug = (slug: string) => LEVELS.find((l) => l.slug === slug) ?? null;
export const levelByCode = (code: string | null | undefined) => LEVELS.find((l) => l.level === code) ?? null;

/** Skills that are auto-marked (free to try inside the 48 hours) vs AI-marked (one free AI check of a kind, then Pro). */
export const isObjectiveSkill = (s: HskSkill) => s === "LISTENING" || s === "READING";
