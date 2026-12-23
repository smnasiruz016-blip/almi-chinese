import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { hasPracticeAccess } from "@/lib/billing/free-access";
import { hasPaidAccess } from "@/lib/billing/plans";
import { teacherReady, turnsLeft } from "@/lib/teach/ai";
import { LESSONS, TARGET_STYLE, clientExercise, clientLesson, labelOf, lessonById } from "@/lib/teach/product";
import { requireTeachUser } from "@/lib/teach/guest";
import { lessonStates, profileOf, wordStates } from "@/lib/teach/store";
import { isOpen, warmUp } from "@/teach/engine/path";
import { LessonView } from "@/teach/ui/LessonView";
import type { TalkState } from "@/teach/ui/Talk";

export const metadata: Metadata = { title: "Lesson", robots: { index: false } };

export default async function LessonPage({ params }: { params: Promise<{ lesson: string }> }) {
  const lesson = lessonById((await params).lesson);
  if (!lesson) notFound();
  const user = await requireTeachUser();
  if (!hasPracticeAccess(user)) redirect("/learn");
  const [p, done, words] = await Promise.all([profileOf(user.id), lessonStates(user.id), wordStates(user.id)]);
  if (!isOpen(LESSONS.lessons, p.start ?? "A1", done, lesson)) redirect("/learn");
  const warm = warmUp(LESSONS.lessons, lesson, done, words);
  const weak = [...new Set(warm.flatMap((w) => w.exercise.tests))].filter((id) => words.some((x) => x.id === id && x.misses > 1));
  const state: TalkState["state"] = !hasPaidAccess(user) ? "PRO" : !teacherReady() ? "NO_AI" : "OPEN";
  const left = state === "OPEN" ? await turnsLeft(user.id) : 0;
  return (
    <LessonView
      lesson={clientLesson(lesson)} warmUp={warm.map((w) => ({ lessonId: w.lessonId, exercise: clientExercise(w.exercise) }))}
      focus={weak.map(labelOf).filter((x): x is string => !!x)} ui={p.ui} tc={TARGET_STYLE} home="/learn"
      talk={{ state: state === "OPEN" && left === 0 ? "CAP" : state, left }}
    />
  );
}
