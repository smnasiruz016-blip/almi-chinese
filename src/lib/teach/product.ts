// THE CHINESE TEACHER · everything the shared engine (src/teach/engine) needs to know about this product, in one file.
// The next language app writes its own copy of this file; the engine and the screens stay the same.
import raw from "@/data/teach/bundle.json";
import { checkZh } from "@/lib/hsk/validate";
import type { Explain, Exercise, Lesson, Option, PlacementItem, Target, TeachBundle, TeachConfig, Word } from "@/teach/engine/types";

/** The free Edge voice of each role in the lessons, chosen to be told apart by ear: Teacher Wang is a calm grown man, Ali a young man,
 *  Mary a woman, Xiaoming a child. (The HSK practice clips have their own list, src/lib/hsk/types.ts.) */
export const TEACH_VOICES: Record<string, string> = {
  F1: "zh-CN-XiaoxiaoNeural", // Mary; also reads the words, the examples and the speaking sentences
  F2: "zh-CN-XiaoyiNeural",
  M1: "zh-CN-YunyangNeural", // Teacher Wang
  M2: "zh-CN-YunxiNeural", // Ali
  M3: "zh-CN-YunxiaNeural", // Xiaoming, a child
};
/** Yunxia's own pitch is too near a woman's. Raised, Xiaoming's median is about 410 Hz: Mary 242, F2 308, Ali 174, Teacher Wang 152. */
export const VOICE_PITCH: Record<string, string> = { M3: "+40Hz" };
/** Who opens the AI conversation: the people of the course keep their own voice; anybody else (shop assistant, doctor, neighbour …) is F2,
 *  so a stranger never sounds like Mary. Read from the start of the lesson's role text, so a new lesson needs no code. */
export const talkVoice = (role: string) => ({ "Teacher Wang": "M1", Mary: "F1", Ali: "M2", Xiaoming: "M3" })[/^(Teacher Wang|Mary|Ali|Xiaoming)\b/.exec(role)?.[1] ?? ""] ?? "F2";
/** The units a review question names in its own words, "Review (Units 6 and 14). …" → [6, 14]. */
export const namedUnits = (prompt: string): number[] => (/^Review \(Units? ([^)]*)\)/.exec(prompt)?.[1].match(/\d+/g) ?? []).map(Number);

/** Words that Mary's voice says unclearly when they stand alone (measured, scripts/audio/one-syllable.py and near-choice.py): the voice that says them well. */
export const WORD_VOICE: Record<string, string> = { 二: "F2", 月: "F2", 女: "F2", 女士: "F2", 们: "F2", 哪: "M2", 雨: "M2", 雪: "M2", 觉得: "M2" };
/** Words the voice says clearly only at another speed (same measurement). */
export const WORD_RATE: Record<string, string> = { 也: "-50%", 五: "-15%", 弟弟: "-20%", 女士: "-20%", 觉得: "-35%", 们: "-20%", "您女儿呢？": "-15%" };
/** 儿 at the end of a syllable (哪儿 nǎr). Of the free voices only Ali's really says the r: its third resonance falls to about 2,400 Hz in all
 *  five words measured, in the other voices it does not. So what no character says (words, examples, sentences to repeat) is his. */
export const ERHUA_VOICE = "M2", ERHUA_WORD_RATE = "-20%";
export const hasErhua = (t: { text: string; reading?: string }) => t.text.includes("儿") && /r(?!\p{L})/u.test((t.reading ?? "").replace(/(^|[\s’'-])[éè]r/gu, "$1"));
/** The free voices read 的 alone with a wrong vowel (nearly "da"). Its clip is the last syllable of this phrase, where the voice says it right. */
export const WORD_FROM: Record<string, string> = { 的: "我的" };
/** A one-syllable clip lasts under 0.3 s at normal speed, too short to learn from. */
export const ONE_SYLLABLE_RATE = "-35%";

/** Particles said in the neutral tone: their correct pinyin has no tone mark, so a whole text that is only one of them needs none. */
const NEUTRAL: Record<string, string> = { 吗: "ma", 呢: "ne", 吧: "ba", 的: "de", 得: "de", 地: "de", 着: "zhe", 了: "le", 过: "guo", 们: "men", 啊: "a", 呀: "ya" };

/** Lesson files carry a course code (A1 …). It is only the file's own label: the learner reads "Level 1", and no code is ever turned
 *  into an HSK level or the other way round, because no official table between the two exists. */
const COURSE: Record<string, string> = { A1: "1", A2: "2", B1: "3", B2: "4", C1: "5" };

export const TEACH: TeachConfig = {
  lang: "zh",
  langTag: "zh-CN",
  readingTag: "zh-Latn-pinyin",
  languageName: "Mandarin Chinese (simplified characters)",
  readingName: "pinyin with tone marks",
  audioBase: "/teach/audio",
  voices: Object.keys(TEACH_VOICES),
  checkTarget: (t, level, where) => {
    const errs: string[] = [];
    checkZh({ zh: t.text, pinyin: t.reading }, where, errs, { needPinyin: level !== "B2" && level !== "C1" && NEUTRAL[t.text] !== t.reading });
    return errs;
  },
  lessonLevelName: (level) => COURSE[level] ?? level,
  placementLevelName: (level) => level.replace(/^HSK/, ""),
  // Not one level passed: Unit 1. Above that there are no lessons yet, so the learner gets the pack's message and an offer to review
  // Level 1. When lessons for the next level are imported, add their first course code here.
  startAfter: (passed) => (passed === 0 ? "A1" : null),
};

/** How the taught language is marked up on every screen (the classes are in globals.css). */
export const TARGET_STYLE = { langTag: TEACH.langTag, readingTag: TEACH.readingTag, textClass: "zh", readingClass: "py", script: "\\p{Script=Han}" };

/** The served lessons. IMPORTED, so the build always ships them with the code. Empty until the verified pack is imported. */
export const LESSONS = raw as unknown as TeachBundle;
export const LESSONS_IN = LESSONS.packVersion !== null && LESSONS.lessons.length > 0;
/** The review lesson that a learner placed above the lessons is offered. */
export const REVIEW_ID = LESSONS.lessons.find((l) => l.kind === "review")?.id ?? null;
export const lessonById = (id: string): Lesson | null => LESSONS.lessons.find((l) => l.id === id) ?? null;

const WORDS = new Map<string, Word>(LESSONS.lessons.flatMap((l) => l.words.map((w) => [w.id, w] as const)));
const GRAMMAR = new Map<string, string>(LESSONS.lessons.flatMap((l) => l.grammar.map((g) => [g.id, g.title.en] as const)));
export const wordById = (id: string) => WORDS.get(id) ?? null;
/** What the AI is told about a weak id. Unknown ids (an older pack) give null and are left out. */
/** The same for a screen: a grammar point in the learner's own language, a word as it is. */
export const focusOf = (id: string): Explain | null => { const w = WORDS.get(id)?.text; return w ? { en: w, "ur-Latn": w, ar: w } : LESSONS.lessons.flatMap((l) => l.grammar).find((g) => g.id === id)?.title ?? null; };
export const labelOf = (id: string): string | null => WORDS.get(id)?.text ?? GRAMMAR.get(id) ?? null;

/** For the browser: clip ids become addresses; a clip that is not ear-checked has none. */
export function clientTarget<T extends Target>(t: T): T {
  const a = t.audio ? LESSONS.audio[t.audio] : undefined;
  return { ...t, audio: a?.earCheck === "PASS" ? `${TEACH.audioBase}/${a.file}` : undefined };
}

export type ClientExercise = Pick<Exercise, "id" | "type" | "prompt" | "show"> & { hear?: string[]; options?: Option[]; pieces?: Target[] };
export type ClientLesson = Pick<Lesson, "id" | "title" | "goal" | "words" | "grammar" | "notes" | "dialogues" | "speaking"> & { level: string; exercises: ClientExercise[]; talk: { scene: Lesson["talk"]["scene"]; opening: Target } };

export const clientExercise = (e: Exercise): ClientExercise => ({ id: e.id, type: e.type, prompt: e.prompt, show: e.show, hear: e.hear?.map((t) => clientTarget(t).audio ?? ""), ...(e.type === "CHOICE" ? { options: e.options } : e.type === "ORDER" ? { pieces: e.pieces } : {}) });
/** After a missed review question: where to go back to. */
export const backTo = (e: Exercise): { id: string; title: Lesson["title"] }[] => (e.back ?? []).flatMap((id) => { const l = lessonById(id); return l ? [{ id, title: l.title }] : []; });
/** No key, no reason, no provenance, and nothing of the AI's instructions leaves the server. */
export function clientLesson(l: Lesson): ClientLesson {
  return {
    id: l.id, level: TEACH.lessonLevelName(l.level), title: l.title, goal: l.goal,
    words: l.words.map(clientTarget), grammar: l.grammar.map((g) => ({ ...g, examples: g.examples.map(clientTarget) })),
    notes: l.notes, dialogues: l.dialogues.map((d) => ({ title: d.title, lines: d.lines.map(clientTarget) })), speaking: l.speaking.map(clientTarget),
    exercises: l.exercises.map(clientExercise),
    talk: { scene: l.talk.scene, opening: clientTarget(l.talk.opening) },
  };
}
export type ClientPlacement = Pick<PlacementItem, "id" | "prompt" | "show" | "options" | "plays"> & { hear?: string[] };
export const clientPlacement = (i: PlacementItem): ClientPlacement => ({ id: i.id, prompt: i.prompt, show: i.show, options: i.options, ...(i.hear ? { hear: i.hear.map((t) => clientTarget(t).audio ?? ""), plays: i.plays } : {}) });
