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
/** The course begins here. */
export const FIRST: Cefr = CEFR[0];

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
  /** Review lessons only, written by the importer: the lessons that taught this, where a learner who misses it is sent back to. */
  back?: string[];
} & (
  | { type: "CHOICE"; options: Option[]; correct: number }
  | { type: "ORDER"; pieces: Target[]; order: number[] }
  | { type: "FILL"; accepted: string[] }
);

export interface Lesson {
  id: string;
  level: Cefr;
  /** From 1. Order 0 is a STARTER lesson (letters and sounds): open to everybody, offered, never a step the learner must take. */
  order: number;
  /** A review lesson only practises what earlier lessons taught: it may have no new words and no new grammar. */
  kind?: "review";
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
/** `native_speaker_review` may be "pending": it is allowed, and no screen may then claim a person checked the lesson. */
export interface Provenance { author: string; verifiedBy: string; verifiedOn: string; native_speaker_review?: string }

/** One placement question. Marked on the server; the key never leaves it before the test is over. */
export interface PlacementItem {
  id: string;
  /** One of the policy's levels. These are the EXAM's own levels; the engine never turns them into a lesson level by itself. */
  level: string;
  prompt: Explain;
  show?: Target;
  /** Listening question: only the sound is sent; the text never leaves the server. */
  hear?: Line[];
  /** How often each line may be played; left out = as often as the learner likes. */
  plays?: number;
  options: Option[];
  correct: number;
  provenance: Provenance;
}

/** The rules and the messages of the placement test, both from the pack. */
export interface PlacementPolicy {
  /** In test order. The test stops at the first level not passed. */
  levels: string[];
  perLevel: number;
  passRight: number;
  /** What the learner is told: results[n] = n levels passed, so there is one more message than there are levels. */
  results: Explain[];
  /** The button that offers the first lessons to a learner who was placed above them. */
  offerReview: Explain;
  /** The question that shows whether the learner can read the script at all. Not answered right: the starter lesson is offered with the
   *  result, whatever the score. */
  starter?: { item: string; lesson: string; message: Explain; offer: Explain };
}

export interface TeachBundle {
  /** null = no verified pack imported yet: every surface says lessons are coming. */
  packVersion: string | null;
  importedAt: string | null;
  /** The product's exam level beside each CEFR level (shown beside A1, A2 …), only where the pack gives it WITH its source. */
  examLevels: Partial<Record<Cefr, { name: string; source: string }>>;
  placementPolicy: PlacementPolicy | null;
  placement: PlacementItem[];
  lessons: Lesson[];
  /** Words the pack declares beside its level's official list (names, grammar forms). */
  declared?: string[];
  audio: Record<string, { file: string; text: string; seconds: number; earCheck: "PASS" }>;
}

export interface TeachConfig {
  /** true: the taught language puts spaces between its words. Ordering pieces are then joined with a space, a typed answer needs its
   *  spaces, and speaking is compared word by word. Left out: no spaces, compared sign by sign. */
  spaced?: boolean;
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
  checkTarget: (t: Target, level: string, where: string) => string[];
  /** What a learner reads for a lesson level and for a placement level. The codes in the files (A1 …) are never shown. */
  lessonLevelName: (level: Cefr) => string;
  placementLevelName: (level: string) => string;
  /** The first lesson level for a learner who passed this many placement levels; null = no such lessons yet. */
  startAfter: (passed: number) => Cefr | null;
}

/** What the learner's record holds for the path. */
export interface WordState { id: string; box: number; dueDay: number; misses: number }
/** `wrong`: the exercises whose last answer was wrong. */
export interface LessonState { lessonId: string; done: boolean; right: number; total: number; wrong?: string[] }
