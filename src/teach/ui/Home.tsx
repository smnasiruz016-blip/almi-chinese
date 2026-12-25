"use client";

// The learner's teacher page: explanation language, where to start, the next step, and the path.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CEFR, FIRST, UI_LANGS, type Cefr, type Explain, type UiLang } from "../engine/types";
import { BTN, BTN2, CARD, LanguagePicker, NOTE, Said, post, say } from "./parts";
import { STRINGS } from "./strings";

export type HomeProps = {
  ui: UiLang; start: Cefr | null; hasPlacement: boolean; home: string;
  /** The learner was placed above the lessons there are: the pack's message, and the review it offers (null: practice is locked). */
  placed: { message: Explain; offer: { text: Explain; id: string } | null } | null;
  next: { kind: "REVIEW"; count: number } | { kind: "AGAIN" | "LESSON"; id: string; title: Explain; focus: Explain[]; missed?: boolean } | { kind: "FINISHED" } | null;
  due: number;
  lessons: { id: string; level: Cefr; levelName: string; title: Explain; done: boolean; open: boolean; right: number; total: number }[];
  /** false = no verified lessons yet */
  ready: boolean;
};

export function TeachHome(p: HomeProps) {
  const { ui, home } = p, s = STRINGS[ui], router = useRouter(), [busy, setBusy] = useState(false), [bad, setBad] = useState(false), [level, setLevel] = useState<Cefr>(p.start ?? FIRST);
  const levels = CEFR.filter((l) => p.lessons.some((x) => x.level === l));
  const begin = async (start: Cefr) => { setBusy(true); const r = await post("profile", { start }); setBusy(false); setBad(!r.ok); if (r.ok) router.refresh(); };
  const levelName = (l: Cefr) => p.lessons.find((x) => x.level === l)?.levelName ?? "";

  return (
    <Said ui={ui} className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl font-semibold text-almi-ink">{s.learn}</h1>
        <LanguagePicker ui={ui} langs={UI_LANGS} onSaved={() => router.refresh()} />
      </header>
      {!p.ready ? <p className={NOTE}>{s.coming}</p> : (
        <>
          {p.placed ? (
            <section className={CARD}>
              <p className="text-almi-ink">{say(p.placed.message, ui)}</p>
              {p.placed.offer ? <a href={`${home}/${p.placed.offer.id}`} className={`${BTN} mt-3`}>{say(p.placed.offer.text, ui)}</a> : null}
            </section>
          ) : null}
          {p.next && (p.start || (p.placed && (p.next.kind === "REVIEW" || p.next.kind === "AGAIN"))) ? (
            <section className={CARD} aria-labelledby="teach-next">
              <h2 id="teach-next" className="text-xl font-semibold text-almi-ink">{s.nextStep}</h2>
              {p.next.kind === "REVIEW" ? <><p className="mt-1 text-almi-text">{s.reviewDue}: <bdi>{p.next.count}</bdi></p><a href={`${home}/review`} className={`${BTN} mt-3`}>{s.reviewNow}</a></>
                : p.next.kind === "FINISHED" ? <p className="mt-1 text-almi-text">{s.finished}</p>
                : <><p className="mt-1 text-almi-text">{p.next.kind === "AGAIN" ? (p.next.missed ? s.missed : s.again) : s.nextLesson}</p><p className="text-lg font-semibold text-almi-ink">{say(p.next.title, ui)}</p>
                    {p.next.focus.length ? <p className="text-sm text-almi-text">{p.next.kind === "AGAIN" ? "" : `${s.focus}: `}<bdi>{p.next.focus.map((x) => say(x, ui)).join(" · ")}</bdi></p> : null}
                    <a href={`${home}/${p.next.id}`} className={`${BTN} mt-3`}>{s.open}</a></>}
              {p.due > 0 && p.next.kind !== "REVIEW" ? <p className="mt-3"><a href={`${home}/review`} className="inline-flex min-h-[44px] items-center font-semibold text-almi-teal underline">{s.reviewDue}: {p.due}</a></p> : null}
            </section>
          ) : null}
          <section className={CARD} aria-labelledby="teach-start">
            <h2 id="teach-start" className="text-xl font-semibold text-almi-ink">{p.start || p.placed ? s.changeStart : s.whereStart}</h2>
            {p.start ? <p className="mt-1 text-almi-text">{s.level}: <bdi>{levelName(p.start)}</bdi></p> : null}
            <div className="mt-3 flex flex-wrap items-end gap-3">
              {p.hasPlacement ? <a href={`${home}/placement`} className={p.start || p.placed ? BTN2 : BTN}>{s.takeTest}</a> : null}
              {!p.start && !p.placed ? <button type="button" className={BTN2} disabled={busy} onClick={() => void begin(FIRST)}>{s.fromZero}</button> : null}
            </div>
            {p.hasPlacement ? <p className="mt-2 text-sm text-almi-text">{s.testInfo}</p> : null}
            {levels.length > 1 ? <div className="mt-3 flex flex-wrap items-end gap-3">
              <div><label htmlFor="teach-level" className="block text-sm font-semibold text-almi-ink">{s.chooseLevel}</label>
                <select id="teach-level" value={level} onChange={(e) => setLevel(e.target.value as Cefr)} className="mt-1 min-h-[44px] w-40 max-w-full rounded-xl border border-almi-ink/20 bg-white px-3 text-almi-ink">{levels.map((l) => <option key={l} value={l}>{levelName(l)}</option>)}</select></div>
              <button type="button" className={BTN2} disabled={busy} onClick={() => void begin(level)}>{s.save}</button>
            </div> : null}
            <p role="alert" className="text-sm text-almi-coral-deep">{bad ? s.tryAgain : ""}</p>
          </section>
          <section aria-labelledby="teach-path" className="space-y-4">
            <h2 id="teach-path" className="text-xl font-semibold text-almi-ink">{s.path}</h2>
            {levels.map((l) => (
              <div key={l}>
                <h3 className="font-semibold text-almi-teal">{s.level} <bdi>{levelName(l)}</bdi></h3>
                <ol className="mt-2 space-y-2">
                  {p.lessons.filter((x) => x.level === l).map((x) => (
                    <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-almi-ink/10 bg-white px-4 py-2">
                      <span className="min-w-0 text-almi-ink">{say(x.title, ui)}{x.done ? <span className="text-sm text-almi-teal"> · {s.done} <bdi dir="ltr">{x.right} / {x.total}</bdi></span> : null}</span>
                      {x.open ? <a href={`${home}/${x.id}`} aria-label={`${s.open}: ${say(x.title, ui)}`} className="inline-flex min-h-[44px] items-center font-semibold text-almi-teal underline">{s.open}</a> : null}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </section>
          <p className="text-sm text-almi-text">{s.quality}</p>
        </>
      )}
    </Said>
  );
}
