"use client";

// The teacher's shared pieces. Product-neutral: the language tags and the CSS classes of the taught language arrive as `tc`.
// Every piece of the taught language is its own element with its own lang and dir, so a screen reader changes voice, and a
// left-to-right sentence stays in order inside a right-to-left (Arabic) explanation.
import { useEffect, useRef, useState } from "react";
import type { Explain, Option, Target, UiLang } from "../engine/types";
import { STRINGS, dirOf } from "./strings";

export type TargetStyle = { langTag: string; readingTag?: string; textClass: string; readingClass: string; /** regex class of the taught script, to mark its words inside an explanation */ script?: string; /** the explanation languages where that script can be told apart; left out = all */ scriptIn?: readonly UiLang[]; /** the taught language puts spaces between words */ spaced?: boolean };

export const BTN = "inline-flex min-h-[44px] max-w-full items-center justify-center rounded-full bg-almi-coral px-6 font-semibold text-almi-ink hover:bg-almi-coral-deep disabled:opacity-50";
export const BTN2 = "inline-flex min-h-[44px] max-w-full items-center justify-center rounded-full border border-almi-ink/20 bg-white px-5 font-semibold text-almi-ink hover:border-almi-teal disabled:opacity-50";
export const CARD = "rounded-2xl border border-almi-ink/10 bg-white p-4 shadow-sm sm:p-5";
export const NOTE = "rounded-2xl border border-almi-accent/40 bg-almi-accent/10 px-4 py-4 text-sm text-almi-ink";

/** Sets the explanation language and its direction for everything inside. */
export function Said({ ui, children, className = "" }: { ui: UiLang; children: React.ReactNode; className?: string }) {
  return <div lang={ui} dir={dirOf(ui)} className={`min-w-0 ${className}`}>{children}</div>;
}

export function T({ t, tc, ui, big = false, gloss = false }: { t: Target; tc: TargetStyle; ui: UiLang; big?: boolean; gloss?: boolean }) {
  return (
    <span className="block min-w-0">
      <span lang={tc.langTag} dir="ltr" className={`${tc.textClass} block [text-align:start] ${big ? "text-2xl" : "text-lg"} text-almi-ink`}>
        {t.reading ? <span lang={tc.readingTag} className={tc.readingClass}>{t.reading}</span> : null}
        <span>{t.text}</span>
      </span>
      {gloss && t.gloss && t.gloss[ui] !== t.text ? <span className="block text-sm text-almi-text">{t.gloss[ui]}</span> : null}
    </span>
  );
}

/** Plays one clip. No clip: no button, never a dead one. The label names the sentence so buttons can be told apart by ear.
 *  `plays`: the clip may be started only this often; a start that the browser refused is not counted. */
export function Listen({ t, ui, plays }: { t: Pick<Target, "audio"> & { text?: string; reading?: string }; ui: UiLang; plays?: number }) {
  const ref = useRef<HTMLAudioElement | null>(null), [used, setUsed] = useState(0), [on, setOn] = useState(false);
  useEffect(() => () => ref.current?.pause(), []);
  if (!t.audio) return null;
  const play = () => { ref.current ??= new Audio(t.audio); ref.current.currentTime = 0; void ref.current.play().catch(() => {}); };
  if (plays !== undefined) {
    const left = plays - used, once = async () => { const a = (ref.current ??= new Audio(t.audio)); a.onended = () => setOn(false); a.currentTime = 0; setOn(true); try { await a.play(); setUsed((n) => n + 1); } catch { setOn(false); } };
    return <span className="inline-flex items-center gap-2"><button type="button" onClick={() => void once()} disabled={on || left < 1} aria-label={`${STRINGS[ui].listen}: ${t.text ?? ""}`} className={`${BTN2} shrink-0 px-4`}><span aria-hidden>▶</span></button><span role="status" className="text-sm text-almi-text"><bdi>{left}</bdi> {STRINGS[ui].playsLeft}</span></span>;
  }
  return <button type="button" onClick={play} aria-label={`${STRINGS[ui].listen}: ${t.reading ?? t.text ?? ""}`} className={`${BTN2} shrink-0 px-4`}><span aria-hidden>▶</span></button>;
}

export const say = (e: Explain, ui: UiLang) => e[ui];

/** Full-width sentence marks. An Arabic text has its own (، ؛ ؟), so these always belong to the taught words beside them. */
const MARKS = "[，。？！、；：…·]";
/** A number written together with the taught word after it (1st, 12°C). */
const NUMBER = "(?:[0-9°][0-9.,:/°]*)?";

/** An explanation in the learner's language. Words of the taught language inside it get their own lang tag.
 *  In a right-to-left explanation a taught sentence is ONE left-to-right piece, marks and numbers included: two pieces with a comma between them
 *  would stand in the wrong order on the screen. Gate: scripts/gates/rtl-runs.mts. */
export function Say({ e, ui, tc }: { e: Explain; ui: UiLang; tc: TargetStyle }) {
  if (!tc.script || (tc.scriptIn && !tc.scriptIn.includes(ui))) return <>{e[ui]}</>;
  const rtl = dirOf(ui) === "rtl", parts = e[ui].split(new RegExp(rtl ? `(${MARKS}*(?:${NUMBER}${tc.script}+${MARKS}*)+)` : `(${tc.script}+)`, "u"));
  return <>{parts.map((x, i) => (i % 2 ? <bdi key={i} dir={rtl ? "ltr" : undefined} lang={tc.langTag} className={tc.textClass}>{x}</bdi> : x))}</>;
}

/** One answer to choose, or the right answer after marking. */
export function Opt({ o, ui, tc }: { o: Option; ui: UiLang; tc: TargetStyle }) {
  if ("text" in o) return <T t={o} tc={tc} ui={ui} />;
  return "say" in o ? <span className="text-lg text-almi-ink"><Say e={o.say} ui={ui} tc={tc} /></span> : <bdi lang={tc.readingTag} className="text-lg text-almi-ink">{o.reading}</bdi>;
}

/** POST to the teacher's API. Never throws; a lost connection is `{ ok: false }`. */
export async function post(action: string, body: object): Promise<{ ok: boolean; reason?: string; [k: string]: unknown }> {
  try {
    const r = await fetch(`/api/teach/${action}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return await r.json();
  } catch { return { ok: false, reason: "TRY_AGAIN" }; }
}

/** Moves the keyboard and the screen reader to the new part of the page when `key` changes (not on first load). */
export function useFocusOn(key: unknown) {
  const ref = useRef<HTMLHeadingElement>(null), first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } ref.current?.focus(); }, [key]);
  return ref;
}

/** One choice out of several, as native radio buttons (arrow keys and screen readers work by themselves). */
export function Choices({ name, options, value, onPick, disabled, tc, ui, extra }: { name: string; options: Option[]; value: number | null | undefined; onPick: (i: number | null) => void; disabled?: boolean; tc: TargetStyle; ui: UiLang; extra?: string }) {
  const row = (i: number | null, body: React.ReactNode) => (
    <label key={String(i)} className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border bg-white px-4 py-2 focus-within:ring-2 focus-within:ring-almi-teal ${value === i ? "border-almi-teal" : "border-almi-ink/15"}`}>
      <input type="radio" name={name} checked={value === i} disabled={disabled} onChange={() => onPick(i)} className="h-5 w-5 shrink-0" />
      {body}
    </label>
  );
  return <div className="space-y-2">{options.map((o, i) => row(i, <Opt o={o} tc={tc} ui={ui} />))}{extra ? row(null, <span>{extra}</span>) : null}</div>;
}

/** The explanation language: saved for the learner, then the page is read again in it. */
export function LanguagePicker({ ui, langs, onSaved }: { ui: UiLang; langs: readonly UiLang[]; onSaved: () => void }) {
  const [busy, setBusy] = useState(false), [bad, setBad] = useState(false), s = STRINGS[ui];
  const pick = async (v: UiLang) => { setBusy(true); const r = await post("profile", { ui: v }); setBusy(false); setBad(!r.ok); if (r.ok) onSaved(); };
  return (
    <div>
      <label className="block text-sm font-semibold text-almi-ink" htmlFor="teach-ui">{s.explainIn}</label>
      <select id="teach-ui" value={ui} disabled={busy} onChange={(e) => void pick(e.target.value as UiLang)} className="mt-1 min-h-[44px] w-56 max-w-full rounded-xl border border-almi-ink/20 bg-white px-3 text-almi-ink">
        {langs.map((l) => <option key={l} value={l} lang={l}>{STRINGS[l].name}</option>)}
      </select>
      <p role="status" className="text-sm text-almi-coral-deep">{bad ? s.tryAgain : ""}</p>
    </div>
  );
}
