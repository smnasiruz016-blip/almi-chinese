// THE LESSON PATH · what to do next. Order of work: (1) review the words that are due when enough of them wait, (2) go back to a
// finished lesson whose grammar or words the learner keeps getting wrong, (3) the next new lesson at the learner's level and above.
// A question missed in a review lesson sends the learner back at once to the lesson that taught it.
// Mistakes come from exercises, reviews AND the AI conversation, so a mistake made in conversation changes the next lesson.
import { CEFR, type Cefr, type Exercise, type Lesson, type LessonState, type WordState } from "./types";

export const REVIEW_FIRST_AT = 8;
/** An id counts as weak from this many misses; practising it right brings the count down. */
export const WEAK_AT = 2;

export const byPath = (a: Lesson, b: Lesson) => CEFR.indexOf(a.level) - CEFR.indexOf(b.level) || a.order - b.order;
export const lessonsFrom = (all: Lesson[], start: Cefr) => all.filter((l) => CEFR.indexOf(l.level) >= CEFR.indexOf(start)).sort(byPath);
/** The starter lesson (order 0): always open, and never the next step by itself. */
export const isStarter = (l: Lesson) => l.order === 0;
export const idsOf = (l: Lesson) => [...l.words.map((w) => w.id), ...l.grammar.map((g) => g.id)];

export type Next =
  | { kind: "REVIEW"; words: string[] }
  | { kind: "AGAIN"; lesson: Lesson; focus: string[]; /** true: missed in a review lesson */ missed?: boolean }
  | { kind: "LESSON"; lesson: Lesson; focus: string[] }
  | { kind: "FINISHED" };

export function weakIds(words: WordState[]): string[] {
  return words.filter((w) => w.misses >= WEAK_AT).sort((a, b) => b.misses - a.misses || (a.id < b.id ? -1 : 1)).map((w) => w.id);
}
export const dueWords = (words: WordState[], today: number) => words.filter((w) => w.dueDay <= today).sort((a, b) => a.dueDay - b.dueDay || b.misses - a.misses).map((w) => w.id);

/** Exercises from FINISHED lessons that practise what is weak now; they open the next lesson. So the lesson adapts, and every
 *  exercise in it still comes from an imported, checked lesson. */
export function warmUp(all: Lesson[], current: Lesson, lessons: LessonState[], words: WordState[], max = 3): { lessonId: string; exercise: Exercise }[] {
  const done = new Set(lessons.filter((l) => l.done).map((l) => l.lessonId)), out: { lessonId: string; exercise: Exercise }[] = [], used = new Set<string>();
  for (const id of weakIds(words)) {
    if (out.length >= max) break;
    for (const l of [...all].sort(byPath)) {
      if (l.id === current.id || !done.has(l.id)) continue;
      const e = l.exercises.find((x) => x.tests.includes(id) && !used.has(x.id));
      if (e) { used.add(e.id); out.push({ lessonId: l.id, exercise: e }); break; }
    }
  }
  return out;
}

/** The first lesson to go back to after a review lesson: a question there was missed and what it tests is still not known. Answering
 *  that right, in the lesson or in the review, takes the miss off, so the learner is not kept there. */
export function backFromReview(all: Lesson[], lessons: LessonState[], words: WordState[]): { lesson: Lesson; focus: string[] } | null {
  const missed = new Set(words.filter((w) => w.misses > 0).map((w) => w.id));
  for (const r of [...all].sort(byPath)) {
    if (r.kind !== "review") continue;
    const wrong = lessons.find((l) => l.lessonId === r.id)?.wrong ?? [];
    for (const e of r.exercises) {
      const lesson = wrong.includes(e.id) ? all.find((l) => l.id === e.back?.[0]) : undefined, focus = e.tests.filter((id) => missed.has(id));
      if (lesson && focus.length) return { lesson, focus };
    }
  }
  return null;
}

/** A learner may open any lesson already done, and new ones only in order from their starting level.
 *  `above`: the test placed the learner above the lessons there are. The review they are offered is open to them, and so is a unit that
 *  a question they missed in it sends them back to; the other lessons keep their order. */
export function isOpen(all: Lesson[], start: Cefr, lessons: LessonState[], lesson: Lesson, above = false): boolean {
  const done = new Set(lessons.filter((l) => l.done).map((l) => l.lessonId));
  if (done.has(lesson.id) || isStarter(lesson)) return true;
  if (above && lesson.kind === "review") return true;
  if (above && all.some((r) => r.kind === "review" && r.exercises.some((e) => e.back?.includes(lesson.id) && lessons.some((l) => l.lessonId === r.id && l.wrong?.includes(e.id))))) return true;
  const path = lessonsFrom(all, start).filter((l) => !isStarter(l));
  return path.find((l) => !done.has(l.id))?.id === lesson.id || (CEFR.indexOf(lesson.level) < CEFR.indexOf(start));
}

export function nextStep(all: Lesson[], start: Cefr, lessons: LessonState[], words: WordState[], today: number): Next {
  const isWord = new Set(all.flatMap((l) => l.words.map((w) => w.id)));
  const due = dueWords(words, today).filter((id) => isWord.has(id)), weak = weakIds(words), done = new Set(lessons.filter((l) => l.done).map((l) => l.lessonId));
  if (due.length >= REVIEW_FIRST_AT) return { kind: "REVIEW", words: due };
  const path = lessonsFrom(all, start).filter((l) => !isStarter(l));
  const back = backFromReview(all, lessons, words);
  if (back) return { kind: "AGAIN", ...back, missed: true };
  // a grammar point that stays weak sends the learner back to the finished lesson that teaches it
  const again = [...all].sort(byPath).filter((l) => done.has(l.id)).map((l) => ({ l, focus: l.grammar.map((g) => g.id).filter((id) => weak.includes(id)) })).find((x) => x.focus.length);
  if (again) return { kind: "AGAIN", lesson: again.l, focus: again.focus };
  const lesson = path.find((l) => !done.has(l.id));
  if (lesson) return { kind: "LESSON", lesson, focus: weak.slice(0, 5) };
  return due.length ? { kind: "REVIEW", words: due } : { kind: "FINISHED" };
}
