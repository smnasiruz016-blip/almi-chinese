// The teacher's database side: the learner's profile, lessons, words, and the daily AI cap. One set of tables for every language app
// (`lang` is part of each key); the content itself is never in the database.
import { prisma } from "@/lib/prisma";
import { TEACH, LESSONS, wordById } from "./product";
import { answered, dayNumber, newWord } from "@/teach/engine/review";
import type { CapStore } from "@/teach/engine/cap";
import { placedFrom } from "@/teach/engine/placement";
import { CEFR, UI_LANGS, type Cefr, type Lesson, type LessonState, type UiLang, type WordState } from "@/teach/engine/types";
import { guest, isGuest } from "./guest";

const lang = TEACH.lang;
export const isUi = (v: unknown): v is UiLang => (UI_LANGS as readonly unknown[]).includes(v);
export const isCefr = (v: unknown): v is Cefr => (CEFR as readonly unknown[]).includes(v);
export const today = () => dayNumber(Date.now());

export async function profileOf(userId: string): Promise<{ ui: UiLang; start: Cefr | null; placed: number | null; /** the test placed them above the lessons there are */ above: boolean }> {
  const p = isGuest(userId) ? await guest.profile() : await prisma.teachProfile.findUnique({ where: { userId_lang: { userId, lang } } });
  const placed = placedFrom(p?.startLevel, LESSONS.placementPolicy);
  return { ui: isUi(p?.uiLang) ? p.uiLang : "en", start: isCefr(p?.startLevel) ? p.startLevel : null, placed, above: placed !== null && placed > 0 };
}
export async function saveProfile(userId: string, data: { uiLang?: UiLang; /** a lesson level, or placedCode() */ startLevel?: string; placedBy?: "TEST" | "CHOSEN" }) {
  if (isGuest(userId)) return guest.saveProfile(data);
  await prisma.teachProfile.upsert({ where: { userId_lang: { userId, lang } }, create: { userId, lang, ...data }, update: data });
}

export async function wordStates(userId: string): Promise<WordState[]> {
  if (isGuest(userId)) return guest.words();
  const rows = await prisma.teachWord.findMany({ where: { userId, lang } });
  return rows.map((r) => ({ id: r.itemId, box: r.box, dueDay: r.dueDay, misses: r.misses }));
}
export async function lessonStates(userId: string): Promise<LessonState[]> {
  const rows = isGuest(userId) ? await guest.lessons() : await prisma.teachLesson.findMany({ where: { userId, lang } });
  return rows.map((r) => { const a = Object.entries((r.answers ?? {}) as Record<string, boolean>); return { lessonId: r.lessonId, done: r.done, right: a.filter(([, ok]) => ok).length, total: a.length, wrong: a.filter(([, ok]) => !ok).map(([id]) => id) }; });
}

/** Right and wrong answers move the words and grammar points they were about. */
export async function recordResults(userId: string, results: { id: string; right: boolean }[]) {
  if (isGuest(userId)) return guest.results(results.slice(0, 40), today());
  for (const { id, right } of results.slice(0, 40)) {
    const key = { userId_lang_itemId: { userId, lang, itemId: id } }, row = await prisma.teachWord.findUnique({ where: key });
    if (!row && right) continue; // nothing to improve yet; a finished lesson adds its words
    const s = answered(row ? { id, box: row.box, dueDay: row.dueDay, misses: row.misses } : newWord(id, today()), right, today());
    const data = { box: s.box, dueDay: s.dueDay, misses: s.misses };
    await prisma.teachWord.upsert({ where: key, create: { userId, lang, itemId: id, ...data }, update: data });
  }
}

/** Saves one exercise result. The lesson is done when every exercise has an answer; its words then enter the review. */
export async function recordExercise(userId: string, lesson: Lesson, exerciseId: string, right: boolean): Promise<{ done: boolean; right: number; total: number }> {
  if (isGuest(userId)) return guest.exercise(lesson, exerciseId, right, today());
  const patch = JSON.stringify({ [exerciseId]: right }), pack = LESSONS.packVersion ?? "none";
  // merged inside the database, so two answers sent at the same moment are both kept
  const rows = await prisma.$queryRaw<{ answers: Record<string, boolean>; done: boolean }[]>`
    INSERT INTO "TeachLesson" ("userId","lang","lessonId","packVersion","answers","updatedAt") VALUES (${userId}, ${lang}, ${lesson.id}, ${pack}, ${patch}::jsonb, now())
    ON CONFLICT ("userId","lang","lessonId") DO UPDATE SET "answers" = "TeachLesson"."answers" || EXCLUDED."answers", "packVersion" = EXCLUDED."packVersion", "updatedAt" = now()
    RETURNING "answers", "done"`;
  const a = rows[0].answers, got = lesson.exercises.filter((e) => e.id in a), done = got.length === lesson.exercises.length;
  if (done && !rows[0].done) {
    await prisma.teachWord.createMany({ data: lesson.words.map((w) => { const s = newWord(w.id, today()); return { userId, lang, itemId: w.id, box: s.box, dueDay: s.dueDay, misses: s.misses }; }), skipDuplicates: true });
    await prisma.teachLesson.update({ where: { userId_lang_lessonId: { userId, lang, lessonId: lesson.id } }, data: { done: true } });
  }
  return { done, right: got.filter((e) => a[e.id]).length, total: lesson.exercises.length };
}

export const isReviewWord = (id: string) => wordById(id) !== null;

export const capStore: CapStore = {
  async reserve(userId, day, units, maxTurns, maxUnits) {
    // ONE statement: Postgres locks the row, so parallel requests are counted one after the other. 0 rows = the cap refused it.
    const n = await prisma.$executeRaw`
      INSERT INTO "TeachAiDay" AS d ("userId","day","turns","units") VALUES (${userId}, ${day}, 1, ${units})
      ON CONFLICT ("userId","day") DO UPDATE SET "turns" = d."turns" + 1, "units" = d."units" + EXCLUDED."units"
      WHERE d."turns" + 1 <= ${maxTurns} AND d."units" + EXCLUDED."units" <= ${maxUnits}`;
    return n === 1;
  },
  async settle(userId, day, reserved, real, giveTurnBack) {
    await prisma.$executeRaw`UPDATE "TeachAiDay" SET "units" = GREATEST(0, "units" - ${reserved} + ${real}), "turns" = GREATEST(0, "turns" - ${giveTurnBack ? 1 : 0}) WHERE "userId" = ${userId} AND "day" = ${day}`;
  },
  async used(userId, day) {
    const r = await prisma.teachAiDay.findUnique({ where: { userId_day: { userId, day } } });
    return { turns: r?.turns ?? 0, units: r?.units ?? 0 };
  },
};
