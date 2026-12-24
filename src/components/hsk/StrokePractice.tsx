"use client";

// Character writing practice with stroke order (hanzi-writer, MIT). Stroke data per character is served from
// public/hsk/strokes/<char>.json, copied by the pack importer from hanzi-writer-data (Arphic Public License; the licence file
// is copied next to the data). Only the characters the verified pack lists for this level are offered.
import { useEffect, useRef, useState } from "react";
import type { CharEntry } from "@/lib/hsk/types";

type Writer = { quiz: (o?: object) => void; animateCharacter: () => void; hideOutline: () => void; showOutline: () => void };

export function StrokePractice({ chars }: { chars: CharEntry[] }) {
  const [k, setK] = useState(0);
  const [msg, setMsg] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const writer = useRef<Writer | null>(null);
  const c = chars[k];

  useEffect(() => {
    let alive = true;
    (async () => {
      const mod = await import("hanzi-writer");
      const HanziWriter = mod.default;
      if (!alive || !box.current || !c) return;
      box.current.innerHTML = "";
      setMsg("");
      writer.current = HanziWriter.create(box.current, c.char, {
        width: 260,
        height: 260,
        padding: 8,
        showOutline: true,
        strokeColor: "#1a1a2e",
        radicalColor: "#0f766e",
        charDataLoader: (ch, onLoad, onError) => {
          fetch(`/hsk/strokes/${encodeURIComponent(ch)}.json`).then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then(onLoad, onError);
        },
      }) as unknown as Writer;
    })().catch(() => setMsg("This character could not load."));
    return () => {
      alive = false;
    };
  }, [c]);

  if (!c) return null;
  const btn = "inline-flex min-h-[44px] items-center rounded-full border border-almi-ink/20 bg-white px-4 font-semibold text-almi-ink hover:border-almi-teal";
  return (
    <div className="space-y-3">
      <p className="text-sm text-almi-text-muted">
        Character {k + 1} of {chars.length} · <span lang="zh-Latn-pinyin" className="py inline">{c.pinyin}</span>
      </p>
      <div ref={box} className="h-[260px] w-[260px] max-w-full touch-none rounded-xl border border-almi-ink/15 bg-white" aria-label={`Writing pad for ${c.char}`} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btn} onClick={() => writer.current?.animateCharacter()}>
          Show stroke order
        </button>
        <button
          type="button"
          className={btn}
          onClick={() => {
            setMsg("Write the character stroke by stroke.");
            writer.current?.quiz({ onComplete: (d: { totalMistakes: number }) => setMsg(d.totalMistakes ? `Done, with ${d.totalMistakes} stroke${d.totalMistakes === 1 ? "" : "s"} to practise again.` : "Done, every stroke right.") });
          }}
        >
          Write it
        </button>
        <button type="button" className={btn} disabled={k === 0} onClick={() => setK(k - 1)}>
          Previous
        </button>
        <button type="button" className={btn} disabled={k >= chars.length - 1} onClick={() => setK(k + 1)}>
          Next
        </button>
      </div>
      {msg ? <p className="text-sm text-almi-ink" aria-live="polite">{msg}</p> : null}
    </div>
  );
}
