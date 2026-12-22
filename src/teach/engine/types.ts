// ALMIWORLD LANGUAGE TEACHER · the content contract. This folder (src/teach/engine) is ONE engine for every AlmiWorld language app:
// it names no language, no exam and no product, imports nothing outside itself, and has no database, network or clock of its own.
// A product gives it a TeachConfig (src/lib/teach/product.ts) and a verified lesson bundle. Copy the folder unchanged into the next
// app; scripts/teach/engine-gate.mts fails if anything product-specific gets in.

/** The languages a learner can choose for explanations. ur-Latn = Urdu in Roman script. */
export const UI_LANGS = ["en", "ur-Latn", "ar"] as const;
export type UiLang = (typeof UI_LANGS)[number];
/** A text the teacher says to the learner, in EVERY explanation language. A lesson with one missing is refused. */
export type Explain = Record<UiLang, string>;

export const CEFR = ["A1", "A2", "B1", "B2", "C1"] as const;
export type Cefr = (typeof CEFR)[number];

/** A piece of the language being taught. `reading` = pinyin, kana, romaji … where the language needs one. */
export interface Target {
  text: string;
  reading?: string;
  gloss?: Explain;
  /** Clip id. The clip is rendered once (free voice) and must have passed the ear check for exactly this text. */
  audio?: string;
}

/** One line that is heard: a text with the voice that says it. */
export type Line = Target & { voice: string };
/** An answer to choose: a text of the taught language, a meaning in the learner's language, or only a reading (which tone is right?). */
export type Option = Target | { say: Explain } | { reading: string };

export interface Word extends Target { id: string; gloss: Explain }
export interface GrammarPoint { id: string; title: Explain; explain: Explain; examples: Target[] }

export type Exercise = {
  id: string;
  /** What it practises: word and grammar ids of this lesson or an earlier one. A wrong answer makes these "weak". */
  tests: string[];
  prompt: Explain;
  show?: Target;
  /** Listening: the learner hears these lines; their text is shown only after the answer. */
  hear?: Line[];
  why: Explain;
} & (
  | { type: "CHOICE"; options: Option[]; correct: number }
  | { type: "ORDER"; pieces: Target[]; order: number[] }
  | { type: "FILL"; accepted: string[] }
);

export interface Lesson {
  id: string;
  level: Cefr;
  order: number;
  title: Explain;
  /** The can-do aim of the lesson. */
  goal: Explain;
  words: Word[];
  grammar: GrammarPoint[];
  dialogues: { title: Explain; lines: (Line & { speaker: string })[] }[];
  /** Pronunciation, culture … shown with the grammar. */
  notes?: { title: Explain; text: Explain }[];
  exercises: Exercise[];
  /** Sentences to say aloud. */
  speaking: Target[];
  talk: { scene: Explain; role: string; opening: Target; aims: string[] };
  provenance: Provenance;
}
export interface Provenance { author: string; verifiedBy: string; verifiedOn: string }

/** One placement question. Marked on the server; the key never leaves it before the test is over. */
export interface PlacementItem {
  id: string;
  level: Cefr;
  prompt: Explain;
  show?: Target;
  options: Option[];
  correct: number;
  provenance: Provenance;
}

export interface TeachBundle {
  /** null = no verified pack imported yet: every surface says lessons are coming. */
  packVersion: string | null;
  importedAt: string | null;
  /** The product's exam level beside each CEFR level (shown beside A1, A2 …), only where the pack gives it WITH its source. */
  examLevels: Partial<Record<Cefr, { name: string; source: string }>>;
  placement: PlacementItem[];
  lessons: Lesson[];
  audio: Record<string, { file: string; text: string; seconds: number; earCheck: "PASS" }>;
}

export interface TeachConfig {
  /** Database key of the language, e.g. "zh". */
  lang: string;
  /** BCP 47 tag put on every piece of the target language. */
  langTag: string;
  readingTag?: string;
  /** English name used in the AI prompt, with its script. */
  languageName: string;
  readingName?: string;
  audioBase: string;
  voices: string[];
  /** Product rules for target text (script, reading marks). Empty = fine. */
  checkTarget: (t: Target, level: Cefr, where: string) => string[];
}

/** What the learner's record holds for the path. */
export interface WordState { id: string; box: number; dueDay: number; misses: number }
export interface LessonState { lessonId: string; done: boolean; right: number; total: number }
