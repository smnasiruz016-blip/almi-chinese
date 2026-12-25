"use client";

// One exercise. Marked on the server; the answer and the reason come back only after the learner has answered.
import { useState } from "react";
import type { Explain, Option, Target, UiLang } from "../engine/types";
import { joined } from "../engine/mark";
import { BTN, BTN2, CARD, Choices, Listen, Opt, Say, T, post, type TargetStyle } from "./parts";
import { STRINGS } from "./strings";

export type ExerciseForCard = { id: string; type: "CHOICE" | "ORDER" | "FILL"; prompt: Explain; show?: Target; /** clip addresses: the text comes only with the answer */ hear?: string[]; options?: Option[]; pieces?: Target[] };
type Marked = { right: boolean; answer: Option; heard: Target[] | null; why: Explain; /** missed in a review lesson: the lessons that teach it */ back?: { id: string; title: Explain }[]; done: boolean };

export function ExerciseCard({ lessonId, e, ui, tc, home, onNext }: { lessonId: string; e: ExerciseForCard; ui: UiLang; tc: TargetStyle; home: string; onNext: () => void }) {
  const s = STRINGS[ui];
  const [pick, setPick] = useState<number | null | undefined>(undefined), [order, setOrder] = useState<number[]>([]), [text, setText] = useState("");
  const [busy, setBusy] = useState(false), [bad, setBad] = useState(false), [m, setM] = useState<Marked | null>(null);
  const ready = e.type === "CHOICE" ? typeof pick === "number" : e.type === "ORDER" ? order.length === e.pieces!.length : text.trim().length > 0;

  const check = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (m) { onNext(); return; }
    if (!ready || busy) return;
    setBusy(true);
    const r = await post("exercise", { lesson: lessonId, exercise: e.id, response: e.type === "CHOICE" ? pick : e.type === "ORDER" ? order : text });
    setBusy(false); setBad(!r.ok); if (r.ok) setM(r as unknown as Marked);
  };

  return (
    <form onSubmit={check} className={CARD}>
      <fieldset className="min-w-0 space-y-3">
        <legend className="text-lg font-semibold text-almi-ink"><Say e={e.prompt} ui={ui} tc={tc} /></legend>
        {e.show ? <T t={e.show} tc={tc} ui={ui} big /> : null}
        {e.hear?.length ? <div className="flex flex-wrap gap-2">{e.hear.map((audio, i) => <Listen key={i} t={{ audio, text: String(i + 1) }} ui={ui} />)}</div> : null}
        {e.type === "CHOICE" ? <Choices name={e.id} options={e.options!} value={pick} onPick={setPick} disabled={!!m || busy} tc={tc} ui={ui} /> : null}
        {e.type === "ORDER" ? (
          <div className="space-y-3">
            <p className="text-sm text-almi-text">{s.tapOrder}</p>
            <p lang={tc.langTag} dir="ltr" aria-live="polite" className={`${tc.textClass} min-h-[44px] rounded-xl border border-dashed border-almi-ink/30 px-3 py-2 text-xl text-almi-ink`}>{joined(order.map((i) => e.pieces![i].text), tc.spaced)}</p>
            <div dir="ltr" className="flex flex-wrap gap-2">
              {e.pieces!.map((p, i) => <button key={i} type="button" className={BTN2} disabled={order.includes(i) || !!m} onClick={() => setOrder([...order, i])}><T t={p} tc={tc} ui={ui} /></button>)}
            </div>
            {order.length && !m ? <button type="button" className={BTN2} onClick={() => setOrder([])}>{s.restart}</button> : null}
          </div>
        ) : null}
        {e.type === "FILL" ? <input value={text} onChange={(x) => setText(x.target.value)} readOnly={!!m} maxLength={200} aria-label={s.typeHere} placeholder={s.typeHere} lang={tc.langTag} dir="auto" autoComplete="off" autoCapitalize="off" className={`${tc.textClass} min-h-[44px] w-full rounded-xl border border-almi-ink/20 bg-white px-3 text-lg text-almi-ink`} /> : null}
      </fieldset>
      <div role="status" className="mt-3">
        {m ? (
          <div className="space-y-1">
            <p className={`font-semibold ${m.right ? "text-almi-teal" : "text-almi-coral-deep"}`}>{m.right ? s.correct : s.wrong}</p>
            {!m.right ? <div className="text-almi-ink"><span>{s.answerIs}</span> <Opt o={m.answer} tc={tc} ui={ui} /></div> : null}
            {m.heard ? <div className="text-almi-ink"><span>{s.youHeard}</span>{m.heard.map((t, i) => <T key={i} t={t} tc={tc} ui={ui} />)}</div> : null}
            <p className="text-almi-text"><Say e={m.why} ui={ui} tc={tc} /></p>
            {m.back?.length ? <div className="mt-2 rounded-xl bg-almi-bg-peach px-3 py-2 text-almi-ink"><p>{s.missed}</p>{m.back.map((l) => <p key={l.id}><a href={`${home}/${l.id}`} className="inline-flex min-h-[44px] items-center font-semibold underline"><Say e={l.title} ui={ui} tc={tc} /></a></p>)}</div> : null}
          </div>
        ) : bad ? <p className="text-almi-coral-deep">{s.tryAgain}</p> : null}
      </div>
      <button type="submit" className={`${BTN} mt-4`} disabled={busy || (!m && !ready)}>{m ? s.more : s.check}</button>
    </form>
  );
}
