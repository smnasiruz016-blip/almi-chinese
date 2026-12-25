"use client";

// The AI conversation of a lesson. The server owns the prompt, the cap and the learner's record; this only shows the turns.
import { useState } from "react";
import type { Explain, Target, UiLang } from "../engine/types";
import { BTN, CARD, Listen, NOTE, T, Say, post, type TargetStyle } from "./parts";
import { STRINGS, type Strings } from "./strings";

/** Why the conversation is shut, or OPEN. Decided by the server when the page is made. */
export type TalkState = { state: "OPEN" | "CAP" | "NO_AI" | "PRO"; left: number };
type Fix = { said: string; better: string; why: string };
type Turn = { who: "learner" | "teacher"; t: Target; meaning?: string; fixes?: Fix[] };

export const talkLine = (st: TalkState["state"], s: Strings) => (st === "CAP" ? s.cap : st === "NO_AI" ? s.noAi : s.pro);

export function Talk({ lessonId, scene, opening, ui, tc, start }: { lessonId: string; scene: Explain; opening: Target; ui: UiLang; tc: TargetStyle; start: TalkState }) {
  const s = STRINGS[ui];
  const [st, setSt] = useState(start), [turns, setTurns] = useState<Turn[]>([]), [text, setText] = useState(""), [busy, setBusy] = useState(false), [bad, setBad] = useState(false);

  const send = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const message = text.trim(); if (!message || busy) return;
    setBusy(true); setBad(false);
    const r = await post("talk", { lesson: lessonId, message, turns: turns.map((t) => ({ who: t.who, text: t.t.text })) });
    setBusy(false);
    if (!r.ok) {
      if (r.reason === "CAP" || r.reason === "NO_AI" || r.reason === "PRO") setSt({ state: r.reason, left: 0 });
      else { setBad(true); if (typeof r.left === "number") setSt({ ...st, left: r.left }); }
      return; // the learner's text stays in the box
    }
    setTurns([...turns, { who: "learner", t: { text: message }, fixes: r.corrections as Fix[] }, { who: "teacher", t: { text: r.say as string, reading: (r.reading as string) || undefined }, meaning: r.meaning as string }]);
    setText(""); setSt({ ...st, left: r.left as number });
  };

  if (st.state !== "OPEN" && !turns.length) return <p className={NOTE}>{talkLine(st.state, s)}</p>;
  return (
    <div className="space-y-4">
      <p className="text-almi-text"><Say e={scene} ui={ui} tc={tc} /></p>
      <ol aria-live="polite" className="space-y-3">
        <li className={CARD}><p className="text-sm font-semibold text-almi-teal">{s.teacher}</p><div className="flex items-start justify-between gap-3"><T t={opening} tc={tc} ui={ui} gloss /><Listen t={opening} ui={ui} /></div></li>
        {turns.map((t, i) => (
          <li key={i} className={CARD}>
            <p className={`text-sm font-semibold ${t.who === "teacher" ? "text-almi-teal" : "text-almi-ink"}`}>{t.who === "teacher" ? s.teacher : s.you}</p>
            <T t={t.t} tc={tc} ui={ui} />
            {t.meaning && t.meaning !== t.t.text ? <p className="text-sm text-almi-text">{t.meaning}</p> : null}
            {t.fixes?.map((f, k) => (
              <div key={k} className="mt-2 rounded-xl bg-almi-bg-peach px-3 py-2 text-almi-ink">
                <p>{s.better} <bdi lang={tc.langTag} className={`${tc.textClass} font-semibold`}>{f.better}</bdi></p>
                <p className="text-sm text-almi-text">{f.why}</p>
              </div>
            ))}
          </li>
        ))}
      </ol>
      {st.state !== "OPEN" ? <p role="status" className={NOTE}>{talkLine(st.state, s)}</p> : (
        <form onSubmit={send} className="space-y-2">
          <label htmlFor="teach-say" className="block text-sm font-semibold text-almi-ink">{s.write}</label>
          <textarea id="teach-say" value={text} maxLength={300} rows={2} dir="auto" lang={tc.langTag} onChange={(e) => setText(e.target.value)} className={`${tc.textClass} w-full rounded-xl border border-almi-ink/20 bg-white px-3 py-2 text-lg text-almi-ink`} />
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className={BTN} disabled={busy || !text.trim()}>{busy ? "…" : s.send}</button>
            <span className="text-sm text-almi-text"><bdi>{st.left}</bdi> {s.left}</span>
          </div>
          <p role="alert" className="text-sm text-almi-coral-deep">{bad ? s.tryAgain : ""}</p>
          <p className="text-sm text-almi-text-muted">{s.aiNote}</p>
        </form>
      )}
    </div>
  );
}
