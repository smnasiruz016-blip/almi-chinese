"use client";

// Review of the words that are due, weakest first. The learner says honestly whether they knew it; the engine plans the next time.
import { useState } from "react";
import type { UiLang, Word } from "../engine/types";
import { BTN, BTN2, CARD, Listen, Said, T, post, useFocusOn, type TargetStyle } from "./parts";
import { STRINGS } from "./strings";

export function Review({ words, ui, tc, home }: { words: Word[]; ui: UiLang; tc: TargetStyle; home: string }) {
  const s = STRINGS[ui], [at, setAt] = useState(0), [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [bad, setBad] = useState(false);
  const w = words[at], head = useFocusOn(at);
  const answer = async (right: boolean) => {
    setBusy(true); const r = await post("review", { id: w.id, right }); setBusy(false); setBad(!r.ok);
    if (r.ok) { setOpen(false); setAt(at + 1); }
  };
  return (
    <Said ui={ui} className="space-y-4">
      <h1 className="text-3xl font-semibold text-almi-ink">{s.reviewDue}</h1>
      <h2 ref={head} tabIndex={-1} className="text-sm font-semibold text-almi-text-muted">{w ? <bdi dir="ltr">{at + 1} / {words.length}</bdi> : words.length ? s.reviewDone : s.nothingDue}</h2>
      {w ? (
        <div className={CARD}>
          <div className="flex items-start justify-between gap-3"><T t={open ? w : { text: w.text }} tc={tc} ui={ui} big /><Listen t={w} ui={ui} /></div>
          <div role="status">{open && w.gloss[ui] !== w.text ? <p className="mt-2 text-lg text-almi-ink">{w.gloss[ui]}</p> : null}</div>
          <div className="mt-4 flex flex-wrap gap-3">
            {open ? <><button type="button" className={BTN} disabled={busy} onClick={() => void answer(true)}>{s.knew}</button><button type="button" className={BTN2} disabled={busy} onClick={() => void answer(false)}>{s.forgot}</button></>
              : <button type="button" className={BTN} onClick={() => setOpen(true)}>{w.gloss[ui] === w.text ? s.check : s.reveal}</button>}
          </div>
          <p role="alert" className="mt-2 text-sm text-almi-coral-deep">{bad ? s.tryAgain : ""}</p>
        </div>
      ) : null}
      <a href={home} className="inline-flex min-h-[44px] items-center font-semibold text-almi-teal underline">{s.back}</a>
    </Said>
  );
}
