"use client";

// The placement test: one question at a time, one level at a time. The server holds the keys and decides when to stop.
import { useEffect, useState } from "react";
import { type Explain, type Option, type Target, type UiLang } from "../engine/types";
import { BTN, BTN2, CARD, Choices, Listen, Said, Say, T, post, useFocusOn, type TargetStyle } from "./parts";
import { STRINGS } from "./strings";

type Item = { id: string; prompt: Explain; show?: Target; /** clip addresses, never the text */ hear?: string[]; plays?: number; options: Option[] };
/** `offer`: the learner is above the lessons there are; this link opens the review for them. */
type Result = { message: Explain; offer: { text: Explain; id: string } | null; /** the learner may not read the script yet: the starter lesson */ starter?: { message: Explain; text: Explain; id: string } | null; right: number; asked: number };

export function Placement({ ui, tc, home }: { ui: UiLang; tc: TargetStyle; home: string }) {
  const s = STRINGS[ui];
  const [items, setItems] = useState<Item[]>([]), [level, setLevel] = useState(""), [at, setAt] = useState(0);
  const [answers, setAnswers] = useState<{ id: string; choice: number | null }[]>([]);
  const [pick, setPick] = useState<number | null | undefined>(undefined), [busy, setBusy] = useState(true), [bad, setBad] = useState(false), [end, setEnd] = useState<Result | null>(null);
  const item = items[at], head = useFocusOn(end ? "end" : item?.id);

  const ask = async (all: { id: string; choice: number | null }[]) => {
    setBusy(true); const r = await post("placement", { answers: all }); setBusy(false); setBad(!r.ok);
    if (!r.ok) return;
    setAnswers(all);
    if (r.done) setEnd(r as unknown as Result); else { setItems(r.items as Item[]); setLevel(r.level as string); setAt(0); setPick(undefined); }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void ask([]); }, []);


  const next = () => {
    if (!item || pick === undefined) return;
    const all = [...answers.filter((a) => a.id !== item.id), { id: item.id, choice: pick }];
    if (at + 1 < items.length) { setAnswers(all); setAt(at + 1); setPick(undefined); } else void ask(all);
  };

  return (
    <Said ui={ui} className="space-y-4">
      <h1 className="text-3xl font-semibold text-almi-ink">{s.placement}</h1>
      {end ? (
        <div className={CARD}>
          <h2 ref={head} tabIndex={-1} className="text-xl font-semibold text-almi-ink"><Say e={end.message} ui={ui} tc={tc} /></h2>
          <p className="mt-1 text-almi-text"><bdi dir="ltr">{end.right} / {end.asked}</bdi> {s.rightOf}</p>
          {end.starter ? <div className="mt-4 rounded-xl bg-almi-bg-peach px-3 py-2 text-almi-ink"><p><Say e={end.starter.message} ui={ui} tc={tc} /></p><a href={`${home}/${end.starter.id}`} className={`${BTN2} mt-2`}>{end.starter.text[ui]}</a></div> : null}
          {end.offer ? <div className="mt-4 flex flex-wrap gap-3"><a href={`${home}/${end.offer.id}`} className={BTN}>{end.offer.text[ui]}</a><a href={home} className={BTN2}>{s.begin}</a></div>
            : <a href={home} className={`${BTN} mt-4`}>{s.begin}</a>}
        </div>
      ) : item ? (
        <div className={CARD}>
          <h2 ref={head} tabIndex={-1} className="text-sm font-semibold text-almi-text-muted">{s.level} <bdi>{level}</bdi> · {s.question} {at + 1} {s.of} {items.length}</h2>
          <fieldset className="mt-2 min-w-0 space-y-3" disabled={busy}>
            <legend className="text-lg font-semibold text-almi-ink"><Say e={item.prompt} ui={ui} tc={tc} /></legend>
            {item.show ? <T t={item.show} tc={tc} ui={ui} big /> : null}
            {item.hear?.length ? <div className="flex flex-wrap gap-2">{item.hear.map((audio, i) => <Listen key={`${item.id}-${i}`} t={{ audio, text: String(i + 1) }} ui={ui} plays={item.plays} />)}</div> : null}
            <Choices name={item.id} options={item.options} value={pick} onPick={setPick} tc={tc} ui={ui} extra={s.dontKnow} />
          </fieldset>
          <button type="button" className={`${BTN} mt-4`} disabled={busy || pick === undefined} onClick={next}>{s.next}</button>
        </div>
      ) : null}
      <p role="alert" className="text-sm text-almi-coral-deep">{bad ? s.tryAgain : ""}</p>
    </Said>
  );
}
