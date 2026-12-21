// The HSK item contract. The verified content pack (pack2026) is written in THIS shape; scripts/pack/import-pack.mts validates
// every item with ./validate and writes src/data/hsk/bundle.json, which is the only thing the app serves.
// The full format, with one schematic example per type, is in _handoffs/factory/AlmiChinese/pack2026/README.md.

import type { HskLevel, HskSkill } from "./levels";

/** A piece of Chinese as the learner sees it. `zh` is simplified Chinese; `pinyin` uses tone MARKS (nǐ hǎo), never numbers. */
export interface Zh {
  zh: string;
  pinyin?: string;
  /** English gloss, shown only where the task allows (never for the text being tested). */
  en?: string;
}

export type ObjectiveType = "MCQ_SINGLE" | "TRUE_FALSE" | "MATCHING" | "ORDERING" | "CHAR_FILL";
export type ProductiveType =
  | "SHORT_ANSWER" // HSK 7-9 subjective listening / reading items
  | "WRITING_PROMPT"
  | "TRANSLATION_WRITTEN"
  | "TRANSLATION_SPOKEN"
  | "SPEAKING_REPEAT" // CTI: Listen and Repeat (HSK 3 Speaking)
  | "SPEAKING_RETELL" // CTI: Listen and Retell (HSK 4-6 Speaking)
  | "SPEAKING_PICTURE" // CTI: Picture Description
  | "SPEAKING_ANSWER"; // CTI: Answer the Questions
export type TaskType = ObjectiveType | ProductiveType;

export const OBJECTIVE_TYPES: ObjectiveType[] = ["MCQ_SINGLE", "TRUE_FALSE", "MATCHING", "ORDERING", "CHAR_FILL"];
export const isObjective = (t: TaskType): t is ObjectiveType => (OBJECTIVE_TYPES as string[]).includes(t);
export const isSpokenType = (t: TaskType) => t.startsWith("SPEAKING_") || t === "TRANSLATION_SPOKEN";

export type Answer =
  | { type: "MCQ_SINGLE"; correctIndex: number }
  | { type: "TRUE_FALSE"; correctIndex: number }
  | { type: "MATCHING"; pairs: [number, number][] }
  | { type: "ORDERING"; order: number[] }
  | { type: "CHAR_FILL"; accepted: string[] };

export interface AudioScript {
  /** File stem; the rendered clip is public/hsk/audio/<id>.mp3. */
  id: string;
  /** One entry per sentence, so each sentence is rendered and ear-checked on its own. voice = a role from VOICES. */
  lines: { voice: VoiceRole; zh: string }[];
}

/** Free Microsoft Edge zh-CN voices (edge-tts, no key, no per-play cost). Roles, so the pack never names a vendor voice id. */
export const VOICES = {
  F1: "zh-CN-XiaoxiaoNeural",
  F2: "zh-CN-XiaoyiNeural",
  M1: "zh-CN-YunxiNeural",
  M2: "zh-CN-YunjianNeural",
  M3: "zh-CN-YunyangNeural",
} as const;
export type VoiceRole = keyof typeof VOICES;

export interface HskItem {
  id: string;
  level: HskLevel;
  skill: HskSkill;
  taskType: TaskType;
  /** CTI's section label: "Section 1"… for the written papers; "Listen and Repeat" etc. for speaking. Must exist in facts. */
  section: string;
  instruction: { en: string; zh?: string };
  /** Reading passage, sentence, or the text a listening question is about (never the listening transcript itself). */
  stimulus?: Zh;
  audio?: AudioScript;
  /** Path inside the pack's images/ folder; copied to public/hsk/img/. */
  image?: { file: string; alt: string };
  question?: Zh;
  options?: Zh[];
  /** MATCHING */
  left?: Zh[];
  right?: Zh[];
  /** ORDERING: the chunks in the order SHOWN; answer.order gives the correct order of their indexes. */
  chunks?: Zh[];
  answer?: Answer;
  /** Why the key is right — shown after the learner answers. */
  explanation?: string;
  /** Productive tasks */
  criteria?: string[];
  length?: { minChars: number; maxChars: number };
  prepSeconds?: number;
  answerSeconds?: number;
  /** For TRANSLATION_*: the source text (not Chinese). */
  source?: { lang: string; text: string };
  modelAnswer?: Zh;
  provenance: { author: string; verifiedBy: string; verifiedOn: string };
}

export interface WordEntry {
  hanzi: string;
  pinyin: string;
  en: string;
  pos?: string;
}

export interface CharEntry {
  char: string;
  pinyin: string;
}

export interface Bundle {
  /** null = no pack imported yet. Every page then says the practice is coming. */
  packVersion: string | null;
  importedAt: string | null;
  items: HskItem[];
  words: Partial<Record<HskLevel, WordEntry[]>>;
  characters: Partial<Record<HskLevel, CharEntry[]>>;
  /** Rendered and ear-checked clips, by audio id. */
  audio: Record<string, { file: string; voices: string[]; seconds: number; earCheck: "PASS" }>;
}
