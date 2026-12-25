"use client";

// One practice item at a time. Objective items are marked on the SERVER (/api/hsk/submit) against the bundle key; the key
// and the explanation come back only after the learner has answered. Productive items (writing, speaking, translation, the
// HSK 7-9 short answers) are self-rated, or get AI feedback (/api/hsk/grade) within the account's access.
import { useState } from "react";
import type { ClientItem } from "@/lib/hsk/bundle";
import { DAILY_MARKS } from "@/lib/hsk/mark-cap";
import type { Zh as ZhText } from "@/lib/hsk/types";
import { Zh } from "./Zh";

type Reveal = {
  correct?: boolean;
  points?: number;
  maxPoints?: number;
  answer?: unknown;
  explanation?: string | null;
  modelAnswer?: ZhText | null;
  transcript?: string[] | null;
  ai?: { band: string; summary: string; strengths: string[]; improvements: string[] } | null;
  aiNote?: string | null;
  error?: string | null;
};

const OBJECTIVE = ["MCQ_SINGLE", "TRUE_FALSE", "MATCHING", "ORDERING", "CHAR_FILL"];
const BTN = "inline-flex min-h-[44px] items-center justify-center rounded-full bg-almi-coral px-6 font-semibold text-almi-ink hover:bg-almi-coral-deep disabled:opacity-50";
const BTN2 = "inline-flex min-h-[44px] items-center justify-center rounded-full border border-almi-ink/20 bg-white px-5 font-semibold text-almi-ink hover:border-almi-teal disabled:opacity-50";

export function ItemRunner({ items }: { items: ClientItem[] }) {
  const [i, setI] = useState(0);
  const item = items[i];
  if (!item) return null;
  return (
    <div className="space-y-4">
      <p className="text-sm text-almi-text-muted">
        Question {i + 1} of {items.length} · {item.section}
      </p>
      <OneItem key={item.id} item={item} />
      <div className="flex flex-wrap gap-3">
        <button type="button" className={BTN2} disabled={i === 0} onClick={() => setI(i - 1)}>
          Previous
        </button>
        <button type="button" className={BTN2} disabled={i >= items.length - 1} onClick={() => setI(i + 1)}>
          Next
        </button>
      </div>
    </div>
  );
}

function OneItem({ item }: { item: ClientItem }) {
  const objective = OBJECTIVE.includes(item.taskType);
  const [choice, setChoice] = useState<number | null>(null);
  const [order, setOrder] = useState<number[]>([]);
  const [pairs, setPairs] = useState<Record<number, number>>({});
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [reveal, setReveal] = useState<Reveal | null>(null);

  const response = (): unknown => {
    switch (item.taskType) {
      case "MCQ_SINGLE":
      case "TRUE_FALSE":
        return choice;
      case "ORDERING":
        return order;
      case "MATCHING":
        return Object.entries(pairs).map(([l, r]) => [Number(l), r]);
      default:
        return text;
    }
  };

  async function post(url: string, body: object): Promise<Record<string, unknown>> {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = (await r.json().catch(() => ({}))) as Record<string, unknown>;
    if (!r.ok) throw new Error(typeof j.error === "string" ? j.error : `Request failed (${r.status})`);
    return j;
  }

  async function submit(selfScore?: string) {
    setBusy(true);
    try {
      const j = await post("/api/hsk/submit", { itemId: item.id, response: response(), selfScore });
      setReveal({
        correct: j.correct as boolean, points: j.points as number, maxPoints: j.maxPoints as number, answer: j.answer,
        explanation: (j.explanation as string) ?? null, modelAnswer: (j.modelAnswer as ZhText) ?? null, transcript: (j.transcript as string[]) ?? null,
      });
    } catch (e) {
      setReveal({ error: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
    }
  }

  async function askAi() {
    setBusy(true);
    try {
      const j = await post("/api/hsk/grade", { itemId: item.id, response: text });
      if (j.available === false) setReveal((r) => ({ ...(r ?? {}), aiNote: "AI feedback is not available right now. Rate your answer against the model answer instead." }));
      else setReveal((r) => ({ ...(r ?? {}), ai: { band: j.band as string, summary: j.summary as string, strengths: (j.strengths as string[]) ?? [], improvements: (j.improvements as string[]) ?? [] }, modelAnswer: (j.modelAnswer as ZhText) ?? r?.modelAnswer ?? null }));
    } catch (e) {
      setReveal((r) => ({ ...(r ?? {}), aiNote: e instanceof Error ? e.message : String(e) }));
    } finally {
      setBusy(false);
    }
  }

  const done = Boolean(reveal && !reveal.error && (objective ? reveal.correct !== undefined : true));

  return (
    <article className="space-y-4 rounded-2xl border border-almi-ink/10 bg-white p-4 shadow-sm sm:p-6">
      <p className="text-base font-semibold text-almi-ink">
        {item.instruction.en}
        {item.instruction.zh ? <Zh text={{ zh: item.instruction.zh }} className="ml-2 font-normal text-almi-text-muted" /> : null}
      </p>
      {item.audioUrl ? (
        <audio controls preload="none" src={item.audioUrl} className="w-full max-w-full">
          Your browser cannot play this clip.
        </audio>
      ) : null}
      {item.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/hsk/img/${item.image.file}`} alt={item.image.alt} className="max-h-72 w-auto max-w-full rounded-lg border border-almi-ink/10" />
      ) : null}
      {item.source ? (
        <p lang={item.source.lang} className="rounded-lg bg-almi-bg p-3 text-almi-ink">
          {item.source.text}
        </p>
      ) : null}
      {item.stimulus ? <Zh text={item.stimulus} block className="rounded-lg bg-almi-bg p-3 text-lg leading-relaxed text-almi-ink" /> : null}
      {item.question ? <Zh text={item.question} block className="text-lg text-almi-ink" /> : null}

      {(item.taskType === "MCQ_SINGLE" || item.taskType === "TRUE_FALSE") && (
        <div className="grid gap-2" role="radiogroup">
          {(item.options ?? []).map((o, k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={choice === k}
              disabled={done}
              onClick={() => setChoice(k)}
              className={`min-h-[44px] rounded-xl border px-4 py-2 text-left text-lg ${choice === k ? "border-almi-teal bg-almi-teal/10" : "border-almi-ink/15 bg-white"}`}
            >
              <span className="mr-2 font-semibold text-almi-text-muted">{String.fromCharCode(65 + k)}</span>
              <Zh text={o} />
            </button>
          ))}
        </div>
      )}

      {item.taskType === "ORDERING" && (
        <div className="space-y-3">
          <div className="min-h-[52px] rounded-xl border border-dashed border-almi-ink/25 p-2 text-lg" aria-live="polite">
            {order.length ? order.map((k) => <Zh key={k} text={item.chunks![k]} className="mr-1" />) : <span className="text-sm text-almi-text-muted">Tap the pieces in order.</span>}
          </div>
          <div className="flex flex-wrap gap-2">
            {(item.chunks ?? []).map((c, k) => (
              <button key={k} type="button" disabled={done || order.includes(k)} onClick={() => setOrder([...order, k])} className="min-h-[44px] rounded-lg border border-almi-ink/15 bg-white px-3 text-lg disabled:opacity-40">
                <Zh text={c} />
              </button>
            ))}
            <button type="button" className={BTN2} disabled={done || !order.length} onClick={() => setOrder([])}>
              Start again
            </button>
          </div>
        </div>
      )}

      {item.taskType === "MATCHING" && (
        <div className="space-y-2">
          {(item.left ?? []).map((l, k) => (
            <label key={k} className="flex flex-wrap items-center gap-3">
              <Zh text={l} className="min-w-0 text-lg" />
              <select
                disabled={done}
                value={pairs[k] ?? ""}
                onChange={(e) => setPairs({ ...pairs, [k]: Number(e.target.value) })}
                className="zh min-h-[44px] w-full min-w-0 max-w-full rounded-md border border-almi-ink/20 bg-white px-2 sm:w-auto"
              >
                <option value="">Choose…</option>
                {(item.right ?? []).map((r, j) => (
                  <option key={j} value={j}>
                    {r.zh}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}

      {!objective || item.taskType === "CHAR_FILL" ? (
        <div className="space-y-2">
          {item.taskType.startsWith("SPEAKING_") || item.taskType === "TRANSLATION_SPOKEN" ? (
            <p className="text-sm text-almi-text-muted">
              Say your answer aloud{item.prepSeconds ? ` after ${item.prepSeconds} seconds to prepare` : ""}, then type what you said to compare it with the model answer or get AI feedback on the words (pronunciation is not judged).
            </p>
          ) : null}
          <textarea
            lang="zh-CN"
            value={text}
            disabled={done && objective}
            onChange={(e) => setText(e.target.value)}
            rows={item.taskType === "CHAR_FILL" ? 1 : 6}
            className="zh w-full max-w-full rounded-xl border border-almi-ink/20 p-3 text-lg"
            placeholder={item.taskType === "CHAR_FILL" ? "汉字" : "用中文写…"}
          />
          {item.length ? (
            <p className="text-sm text-almi-text-muted">
              {[...text.replace(/\s/g, "")].length} characters · this task asks for {item.length.minChars}–{item.length.maxChars}
            </p>
          ) : null}
        </div>
      ) : null}

      {reveal?.error ? <p className="text-sm font-semibold text-almi-coral-deep">{reveal.error}</p> : null}

      {objective ? (
        !done && (
          <button type="button" className={BTN} disabled={busy} onClick={() => submit()}>
            Check answer
          </button>
        )
      ) : !reveal || reveal.error ? (
        <div className="flex flex-wrap gap-3">
          <button type="button" className={BTN} disabled={busy || !text.trim()} onClick={() => submit("SHOWN")}>
            Show the model answer
          </button>
        </div>
      ) : null}

      {done && objective ? (
        <div className={`rounded-xl p-3 ${reveal!.correct ? "bg-almi-teal/10" : "bg-almi-bg-peach"}`}>
          <p className="font-semibold text-almi-ink">
            {reveal!.correct ? "Correct." : `Not quite.${reveal!.maxPoints && reveal!.maxPoints > 1 ? ` ${reveal!.points} of ${reveal!.maxPoints}.` : ""}`}
          </p>
          <KeyLine item={item} answer={reveal!.answer} />
          {reveal!.explanation ? <p className="mt-1 text-sm text-almi-text">{reveal!.explanation}</p> : null}
          {reveal!.transcript?.length ? (
            <div className="mt-2 text-sm">
              <p className="font-semibold text-almi-ink">What you heard</p>
              {reveal!.transcript.map((l, k) => (
                <Zh key={k} text={{ zh: l }} block />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {!objective && reveal && !reveal.error ? (
        <div className="space-y-3 rounded-xl bg-almi-bg p-3">
          {reveal.modelAnswer ? (
            <div>
              <p className="text-sm font-semibold text-almi-ink">Model answer</p>
              <Zh text={reveal.modelAnswer} block showEn className="text-lg" />
            </div>
          ) : null}
          {reveal.transcript?.length ? (
            <div className="text-sm">
              <p className="font-semibold text-almi-ink">What you heard</p>
              {reveal.transcript.map((l, k) => (
                <Zh key={k} text={{ zh: l }} block />
              ))}
            </div>
          ) : null}
          {reveal.ai ? (
            <div className="text-sm">
              <p className="font-semibold text-almi-ink">AI feedback (an estimate, not an HSK score): {reveal.ai.band}</p>
              <p>{reveal.ai.summary}</p>
              {reveal.ai.strengths.length ? <ul className="list-disc pl-5">{reveal.ai.strengths.map((s, k) => <li key={k}>{s}</li>)}</ul> : null}
              {reveal.ai.improvements.length ? <ul className="list-disc pl-5">{reveal.ai.improvements.map((s, k) => <li key={k}>{s}</li>)}</ul> : null}
            </div>
          ) : (
            <button type="button" className={BTN2} disabled={busy || !text.trim()} onClick={askAi}>
              Get AI feedback
            </button>
          )}
          <p className="text-sm text-almi-text-muted">AI marking: up to {DAILY_MARKS} answers a day.</p>
          {reveal.aiNote ? <p className="text-sm text-almi-text">{reveal.aiNote}</p> : null}
        </div>
      ) : null}
    </article>
  );
}

function KeyLine({ item, answer }: { item: ClientItem; answer: unknown }) {
  const a = answer as { type?: string; correctIndex?: number; order?: number[]; accepted?: string[]; pairs?: [number, number][] } | null;
  if (!a?.type) return null;
  if ((a.type === "MCQ_SINGLE" || a.type === "TRUE_FALSE") && typeof a.correctIndex === "number" && item.options?.[a.correctIndex])
    return <p className="text-sm">Answer: {String.fromCharCode(65 + a.correctIndex)} <Zh text={item.options[a.correctIndex]} /></p>;
  if (a.type === "ORDERING" && a.order && item.chunks)
    return <p className="text-sm">Answer: <Zh text={{ zh: a.order.map((k) => item.chunks![k].zh).join("") }} /></p>;
  if (a.type === "CHAR_FILL" && a.accepted?.length) return <p className="text-sm">Answer: <Zh text={{ zh: a.accepted[0] }} /></p>;
  if (a.type === "MATCHING" && a.pairs && item.left && item.right)
    return (
      <ul className="text-sm">
        {a.pairs.map(([l, r], k) => (
          <li key={k}>
            <Zh text={{ zh: item.left![l].zh }} /> → <Zh text={{ zh: item.right![r].zh }} />
          </li>
        ))}
      </ul>
    );
  return null;
}
