"use client";

// A lesson, part by part: words, grammar, dialogue, exercises, speaking, AI conversation.
import { useState } from "react";
import type { Explain, GrammarPoint, Lesson, Target, UiLang, Word } from "../engine/types";
import { ExerciseCard, type ExerciseForCard } from "./ExerciseCard";
import { say, BTN, CARD, Listen, Said, Say, T, useFocusOn, type TargetStyle } from "./parts";
import { Speaking } from "./Speaking";
import { STRINGS } from "./strings";
import { Talk, type TalkState } from "./Talk";

export type LessonForView = { id: string; level: string; title: Explain; goal: Explain; words: Word[]; grammar: GrammarPoint[]; dialogues: Lesson["dialogues"]; notes?: Lesson["notes"]; exercises: ExerciseForCard[]; speaking: Target[]; talk: { scene: Explain; opening: Target } };
const ALL_PARTS = ["words", "grammar", "dialogue", "exercises", "speaking", "talk"] as const;

export function LessonView({ lesson, warmUp, focus, ui, tc, talk, home }: { lesson: LessonForView; warmUp: { lessonId: string; exercise: ExerciseForCard }[]; focus: Explain[]; ui: UiLang; tc: TargetStyle; talk: TalkState; home: string }) {
  // a review lesson has no new words, and perhaps no grammar: no empty part is offered
  const PARTS = ALL_PARTS.filter((p) => (p !== "words" || lesson.words.length) && (p !== "grammar" || lesson.grammar.length || lesson.notes?.length));
  const s = STRINGS[ui], [part, setPart] = useState<(typeof ALL_PARTS)[number]>(PARTS[0]), [at, setAt] = useState(0);
  const head = useFocusOn(`${part}${at}`), after = PARTS[PARTS.indexOf(part) + 1];
  // the learner's weak points first (from finished lessons), then this lesson's own exercises
  const all = [...warmUp, ...lesson.exercises.map((exercise) => ({ lessonId: lesson.id, exercise }))];

  return (
    <Said ui={ui} className="space-y-5">
      <header>
        <p className="text-sm font-semibold text-almi-teal">{s.level} <bdi>{lesson.level}</bdi></p>
        <h1 className="text-3xl font-semibold text-almi-ink"><Say e={lesson.title} ui={ui} tc={tc} /></h1>
        <p className="mt-1 text-almi-text"><Say e={lesson.goal} ui={ui} tc={tc} /></p>
        {focus.length ? <p className="mt-2 text-sm text-almi-text">{s.focus}: <bdi>{focus.map((x) => say(x, ui)).join(" · ")}</bdi></p> : null}
      </header>
      <nav aria-label={s.path} className="flex flex-wrap gap-2">
        {PARTS.map((p) => <button key={p} type="button" aria-current={p === part ? "step" : undefined} onClick={() => { setPart(p); setAt(0); }} className={`min-h-[44px] rounded-full border px-4 text-sm font-semibold ${p === part ? "border-almi-coral bg-almi-coral text-almi-ink" : "border-almi-ink/20 bg-white text-almi-ink"}`}>{s[p]}</button>)}
      </nav>
      <section className="space-y-4">
        <h2 ref={head} tabIndex={-1} className="text-xl font-semibold text-almi-ink">{s[part]}{part === "exercises" && at < all.length ? <> <bdi dir="ltr">{at + 1} / {all.length}</bdi></> : null}</h2>
        {part === "words" ? <ul className="grid gap-3 sm:grid-cols-2">{lesson.words.map((w) => <li key={w.id} className={`${CARD} flex items-start justify-between gap-3`}><T t={w} tc={tc} ui={ui} big gloss /><Listen t={w} ui={ui} /></li>)}</ul> : null}
        {part === "grammar" ? lesson.grammar.map((g) => (
          <article key={g.id} className={CARD}>
            <h3 className="text-lg font-semibold text-almi-ink"><Say e={g.title} ui={ui} tc={tc} /></h3>
            <p className="mt-1 whitespace-pre-line text-almi-text"><Say e={g.explain} ui={ui} tc={tc} /></p>
            <ul className="mt-3 space-y-3">{g.examples.map((t, i) => <li key={i} className="flex items-start justify-between gap-3"><T t={t} tc={tc} ui={ui} gloss /><Listen t={t} ui={ui} /></li>)}</ul>
          </article>
        )) : null}
        {part === "grammar" ? lesson.notes?.map((n, i) => <article key={i} className={CARD}><h3 className="text-lg font-semibold text-almi-ink"><Say e={n.title} ui={ui} tc={tc} /></h3><p className="mt-1 whitespace-pre-line text-almi-text"><Say e={n.text} ui={ui} tc={tc} /></p></article>) : null}
        {part === "dialogue" ? lesson.dialogues.map((d, k) => <div key={k} className="space-y-3"><h3 className="text-lg font-semibold text-almi-ink"><Say e={d.title} ui={ui} tc={tc} /></h3><ol className="space-y-3">{d.lines.map((t, i) => <li key={i} className={`${CARD} flex items-start justify-between gap-3`}><div className="min-w-0"><p className="text-sm font-semibold text-almi-teal"><bdi>{t.speaker}</bdi></p><T t={t} tc={tc} ui={ui} gloss /></div><Listen t={t} ui={ui} /></li>)}</ol></div>) : null}
        {part === "exercises" ? (at < all.length
          ? <ExerciseCard key={`${all[at].lessonId}/${all[at].exercise.id}`} lessonId={all[at].lessonId} e={all[at].exercise} ui={ui} tc={tc} home={home} onNext={() => setAt(at + 1)} />
          : <p role="status" className={CARD}>{s.lessonDone}</p>) : null}
        {part === "speaking" ? <Speaking items={lesson.speaking} ui={ui} tc={tc} /> : null}
        {part === "talk" ? <Talk lessonId={lesson.id} scene={lesson.talk.scene} opening={lesson.talk.opening} ui={ui} tc={tc} start={talk} /> : null}
      </section>
      <div className="flex flex-wrap gap-3">
        {after && (part !== "exercises" || at >= all.length) ? <button type="button" className={BTN} onClick={() => { setPart(after); setAt(0); }}>{s.more}: {s[after]}</button> : null}
        <a href={home} className="inline-flex min-h-[44px] items-center font-semibold text-almi-teal underline">{s.back}</a>
      </div>
    </Said>
  );
}
