"use client";

// Speaking practice at no cost: listen, record yourself, compare by ear. The recording never leaves the device. Where the browser has
// its own speech recognition the learner can ask what it hears; the screen says plainly that this checks words, not tones or accent.
import { useEffect, useRef, useState } from "react";
import { heardMarks } from "../engine/mark";
import type { Target, UiLang } from "../engine/types";
import { BTN2, CARD, Listen, T, type TargetStyle } from "./parts";
import { STRINGS } from "./strings";

type Rec = { lang: string; interimResults: boolean; maxAlternatives: number; onresult: (e: { results: { 0: { transcript: string } }[] }) => void; onerror: () => void; onend: () => void; start(): void; abort(): void };
const recogniser = (): (new () => Rec) | undefined => {
  const w = window as unknown as Record<string, new () => Rec>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

export function Speaking({ items, ui, tc }: { items: Target[]; ui: UiLang; tc: TargetStyle }) {
  const s = STRINGS[ui], [canHear, setCanHear] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setCanHear(!!recogniser()), []);
  return (
    <div className="space-y-4">
      <p className="text-almi-text">{s.sayIt} {s.private}</p>
      {canHear ? <p className="text-sm text-almi-text-muted">{s.recogniseInfo}</p> : null}
      <ul className="space-y-4">{items.map((t, i) => <li key={i}><One t={t} ui={ui} tc={tc} canHear={canHear} /></li>)}</ul>
    </div>
  );
}

function One({ t, ui, tc, canHear }: { t: Target; ui: UiLang; tc: TargetStyle; canHear: boolean }) {
  const s = STRINGS[ui];
  const [state, setState] = useState<"" | "rec" | "hear">(""), [url, setUrl] = useState<string | null>(null), [noMic, setNoMic] = useState(false), [heard, setHeard] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null), sr = useRef<Rec | null>(null), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; sr.current?.abort(); if (rec.current?.state === "recording") rec.current.stop(); }; }, []);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const record = async () => {
    if (state === "rec") { rec.current?.stop(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), off = () => stream.getTracks().forEach((x) => x.stop());
      if (!alive.current) { off(); return; }
      const r = new MediaRecorder(stream), parts: Blob[] = [];
      r.ondataavailable = (e) => parts.push(e.data);
      r.onstop = () => { off(); if (alive.current) { setUrl(URL.createObjectURL(new Blob(parts, { type: r.mimeType }))); setState(""); } };
      rec.current = r; setNoMic(false); setState("rec"); r.start();
      setTimeout(() => { if (r.state === "recording") r.stop(); }, 20_000);
    } catch { setNoMic(true); setState(""); }
  };
  const listen = () => {
    if (state === "hear") { sr.current?.abort(); return; }
    const R = recogniser(); if (!R) return;
    const r = new R(); r.lang = tc.langTag; r.interimResults = false; r.maxAlternatives = 1;
    r.onresult = (e) => setHeard(e.results[0][0].transcript); r.onerror = () => setNoMic(true); r.onend = () => { if (alive.current) setState(""); };
    sr.current = r; setHeard(null); setNoMic(false); setState("hear");
    try { r.start(); } catch { setState(""); setNoMic(true); }
  };

  return (
    <div className={CARD}>
      <div className="flex items-start justify-between gap-3"><T t={t} tc={tc} ui={ui} big gloss /><Listen t={t} ui={ui} /></div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={BTN2} disabled={state === "hear"} onClick={() => void record()}>{state === "rec" ? s.stop : s.record}</button>
        {canHear ? <button type="button" className={BTN2} disabled={state === "rec"} onClick={listen}>{state === "hear" ? s.stop : s.recognise}</button> : null}
      </div>
      {url ? <div className="mt-3"><p className="text-sm font-semibold text-almi-ink">{s.mine}</p><audio controls src={url} aria-label={s.mine} className="mt-1 w-full max-w-full" /></div> : null}
      <div role="status" className="mt-2 text-almi-text">
        {noMic ? <p>{s.noMic}</p> : null}
        {heard !== null ? (
          <p>{s.heard} <bdi lang={tc.langTag} className={tc.textClass}>{heard}</bdi><br />
            <span lang={tc.langTag} dir="ltr" className={`${tc.textClass} text-xl`}>{heardMarks(t.text, heard, tc.spaced).map((c, i) => c.ok ? <span key={i} className="text-almi-teal">{i && tc.spaced ? " " : ""}{c.ch}</span> : <del key={i} className="text-almi-coral-deep">{i && tc.spaced ? " " : ""}{c.ch}</del>)}</span></p>
        ) : null}
      </div>
    </div>
  );
}
