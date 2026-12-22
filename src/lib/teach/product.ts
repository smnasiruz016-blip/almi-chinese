// THE CHINESE TEACHER · everything the shared engine (src/teach/engine) needs to know about this product, in one file.
// The next language app writes its own copy of this file; the engine and the screens stay the same.
import raw from "@/data/teach/bundle.json";
import { checkZh } from "@/lib/hsk/validate";
import { VOICES } from "@/lib/hsk/types";
import type { Exercise, Lesson, Option, PlacementItem, Target, TeachBundle, TeachConfig, Word } from "@/teach/engine/types";

export const TEACH: TeachConfig = {
  lang: "zh",
  langTag: "zh-CN",
  readingTag: "zh-Latn-pinyin",
  languageName: "Mandarin Chinese (simplified characters)",
  readingName: "pinyin with tone marks",
  audioBase: "/teach/audio",
  voices: Object.keys(VOICES),
  checkTarget: (t, level, where) => {
    const errs: string[] = [];
    checkZh({ zh: t.text, pinyin: t.reading }, where, errs, { needPinyin: level === "A1" || level === "A2" || level === "B1" });
    return errs;
  },
};

/** How the taught language is marked up on every screen (the classes are in globals.css). */
export const TARGET_STYLE = { langTag: TEACH.langTag, readingTag: TEACH.readingTag, textClass: "zh", readingClass: "py", script: "\\p{Script=Han}" };

/** The served lessons. IMPORTED, so the build always ships them with the code. Empty until the verified pack is imported. */
export const LESSONS = raw as unknown as TeachBundle;
export const LESSONS_IN = LESSONS.packVersion !== null && LESSONS.lessons.length > 0;
export const lessonById = (id: string): Lesson | null => LESSONS.lessons.find((l) => l.id === id) ?? null;

const WORDS = new Map<string, Word>(LESSONS.lessons.flatMap((l) => l.words.map((w) => [w.id, w] as const)));
const GRAMMAR = new Map<string, string>(LESSONS.lessons.flatMap((l) => l.grammar.map((g) => [g.id, g.title.en] as const)));
export const wordById = (id: string) => WORDS.get(id) ?? null;
/** What the AI is told about a weak id. Unknown ids (an older pack) give null and are left out. */
export const labelOf = (id: string): string | null => WORDS.get(id)?.text ?? GRAMMAR.get(id) ?? null;

/** For the browser: clip ids become addresses; a clip that is not ear-checked has none. */
export function clientTarget<T extends Target>(t: T): T {
  const a = t.audio ? LESSONS.audio[t.audio] : undefined;
  return { ...t, audio: a?.earCheck === "PASS" ? `${TEACH.audioBase}/${a.file}` : undefined };
}

export type ClientExercise = Pick<Exercise, "id" | "type" | "prompt" | "show"> & { hear?: string[]; options?: Option[]; pieces?: Target[] };
export type ClientLesson = Pick<Lesson, "id" | "level" | "title" | "goal" | "words" | "grammar" | "notes" | "dialogues" | "speaking"> & { exercises: ClientExercise[]; talk: { scene: Lesson["talk"]["scene"]; opening: Target } };

export const clientExercise = (e: Exercise): ClientExercise => ({ id: e.id, type: e.type, prompt: e.prompt, show: e.show, hear: e.hear?.map((t) => clientTarget(t).audio ?? ""), ...(e.type === "CHOICE" ? { options: e.options } : e.type === "ORDER" ? { pieces: e.pieces } : {}) });
/** No key, no reason, no provenance, and nothing of the AI's instructions leaves the server. */
export function clientLesson(l: Lesson): ClientLesson {
  return {
    id: l.id, level: l.level, title: l.title, goal: l.goal,
    words: l.words.map(clientTarget), grammar: l.grammar.map((g) => ({ ...g, examples: g.examples.map(clientTarget) })),
    notes: l.notes, dialogues: l.dialogues.map((d) => ({ title: d.title, lines: d.lines.map(clientTarget) })), speaking: l.speaking.map(clientTarget),
    exercises: l.exercises.map(clientExercise),
    talk: { scene: l.talk.scene, opening: clientTarget(l.talk.opening) },
  };
}
export type ClientPlacement = Pick<PlacementItem, "id" | "prompt" | "show" | "options">;
export const clientPlacement = (i: PlacementItem): ClientPlacement => ({ id: i.id, prompt: i.prompt, show: i.show, options: i.options });
