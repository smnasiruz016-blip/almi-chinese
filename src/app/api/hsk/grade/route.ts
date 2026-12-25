// AI feedback for productive HSK tasks (writing, speaking typed as text, translation, HSK 7-9 short answers).
// The task, level and criteria come from the SERVER-loaded bundle item; the client sends only { itemId, response }.
// Access: paid (owner + comp inside hasPaidAccess), or ONE free AI check of a kind inside the free 48 hours (aiGate).
// Daily limit: DAILY_MARKS answers a learner (src/lib/hsk/mark-cap.ts), reserved in one database step before the AI is called.
// No key configured → { ok: true, available: false } and the learner rates against the model answer instead.

import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { aiGate } from "@/lib/billing/free-access";
import { prisma } from "@/lib/prisma";
import { getAnthropicClient, recordCost } from "@/lib/ai/anthropic-client";
import { MODELS, PRICING_USD_PER_MTOK } from "@/lib/ai/models";
import { BUNDLE, itemById } from "@/lib/hsk/bundle";
import { isObjective, isSpokenType } from "@/lib/hsk/types";
import { buildGradePrompt, parseFeedback, aiFeatureFor, countAiScored, type AiFeedback } from "@/lib/hsk/productive";
import { MARK_CAP, MARK_MAX_TOKENS, MARKS_USED, MAX_ANSWER_CHARS } from "@/lib/hsk/mark-cap";
import { capStore } from "@/lib/teach/store";
import { UNITS_PER_DOLLAR, bytes, ceilingUnits, underCap, type Capped } from "@/teach/engine/cap";

export const runtime = "nodejs";
export const maxDuration = 60;

const keyAvailable = () => {
  const k = process.env.ANTHROPIC_API_KEY;
  return !!k && k.length >= 20 && k !== "TODO_FOUNDER_PROVIDES";
};

export async function POST(req: Request): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "Please log in." }, { status: 401 });

  let body: { itemId?: unknown; response?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid body" }, { status: 400 });
  }
  const response = typeof body.response === "string" ? body.response.trim() : "";
  if ([...response.replace(/\s/g, "")].length < 2) return NextResponse.json({ ok: false, error: "Write a fuller answer first." }, { status: 400 });

  if (response.length > MAX_ANSWER_CHARS) return NextResponse.json({ ok: false, error: `Your answer is too long. Use up to ${MAX_ANSWER_CHARS.toLocaleString("en")} characters.` }, { status: 400 });

  const item = typeof body.itemId === "string" ? itemById(body.itemId) : null;
  if (!item) return NextResponse.json({ ok: false, error: "Unknown item" }, { status: 404 });
  if (isObjective(item.taskType)) return NextResponse.json({ ok: false, error: "This task is marked automatically." }, { status: 400 });

  if (!keyAvailable()) return NextResponse.json({ ok: true, available: false });

  const kind = isSpokenType(item.taskType) ? "SPEAKING" : "WRITING";
  const feature = aiFeatureFor(kind);
  const gate = await aiGate(user, kind, () => countAiScored(user.id, kind));
  if (!gate.ok) return NextResponse.json(gate.body, { status: gate.status });

  const { system, user: userMsg } = buildGradePrompt(item, response);
  const rates = PRICING_USD_PER_MTOK[MODELS.SONNET];
  let marked: Capped<AiFeedback>;
  try {
    marked = await underCap<AiFeedback>(capStore, user.id, Date.now(), ceilingUnits(rates, bytes(system) + bytes(userMsg), MARK_MAX_TOKENS), async () => {
      try {
        // no automatic retry: a retried call could be charged twice for one reservation
        const msg = await getAnthropicClient().messages.create({
          model: MODELS.SONNET,
          max_tokens: MARK_MAX_TOKENS,
          temperature: 0.2,
          system,
          messages: [{ role: "user", content: userMsg }],
        }, { maxRetries: 0, timeout: 45_000 });
        const u = { inputTokens: msg.usage.input_tokens, outputTokens: msg.usage.output_tokens };
        await recordCost({ userId: user.id, feature, model: MODELS.SONNET, usage: u, success: true });
        return { value: parseFeedback(msg.content.map((b) => (b.type === "text" ? b.text : "")).join("")), realUnits: ((u.inputTokens * rates.input + u.outputTokens * rates.output) / 1_000_000) * UNITS_PER_DOLLAR };
      } catch (e) {
        await recordCost({ userId: user.id, feature, model: MODELS.SONNET, usage: { inputTokens: 0, outputTokens: 0 }, success: false, errorMessage: e instanceof Error ? e.message : String(e) });
        // an answer with an error status is not charged; a lost connection or a timeout may have been
        return { value: null, realUnits: e instanceof Anthropic.APIError && typeof e.status === "number" ? 0 : null };
      }
    }, MARK_CAP);
  } catch (e) {
    console.error("[hsk/grade] the daily limit could not be read or written", e);
    await gate.release();
    return NextResponse.json({ ok: true, available: false });
  }
  if (!marked.ok) {
    await gate.release();
    return NextResponse.json({ ok: false, reason: "CAP", error: MARKS_USED }, { status: 429 });
  }
  const feedback = marked.value;
  if (!feedback) {
    await gate.release(); // RR-399 A3: the learner received nothing, so the free use is given back
    return NextResponse.json({ ok: true, available: false });
  }

  try {
    await prisma.hskAttempt.create({
      data: {
        userId: user.id, itemId: item.id, packVersion: BUNDLE.packVersion ?? "none", level: item.level, skill: item.skill,
        taskType: item.taskType, status: "EVALUATED", response: { text: response }, aiFeedback: feedback as unknown as object, readiness: feedback.band,
      },
    });
  } catch (e) {
    console.error("[hsk/grade] HskAttempt insert FAILED: the learner's history did not save", e);
  }
  return NextResponse.json({ ok: true, available: true, ...feedback, left: marked.left, modelAnswer: item.modelAnswer ?? null });
}
