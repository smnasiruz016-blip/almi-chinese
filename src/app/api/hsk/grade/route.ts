// AI feedback for productive HSK tasks (writing, speaking typed as text, translation, HSK 7-9 short answers).
// The task, level and criteria come from the SERVER-loaded bundle item; the client sends only { itemId, response }.
// Access: paid (owner + comp inside hasPaidAccess), or ONE free AI check of a kind inside the free 48 hours (aiGate).
// No key configured → { ok: true, available: false } and the learner rates against the model answer instead.

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { aiGate } from "@/lib/billing/free-access";
import { prisma } from "@/lib/prisma";
import { getAnthropicClient, recordCost } from "@/lib/ai/anthropic-client";
import { MODELS } from "@/lib/ai/models";
import { BUNDLE, itemById } from "@/lib/hsk/bundle";
import { isObjective, isSpokenType } from "@/lib/hsk/types";
import { buildGradePrompt, parseFeedback, aiFeatureFor, countAiScored } from "@/lib/hsk/productive";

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

  const item = typeof body.itemId === "string" ? itemById(body.itemId) : null;
  if (!item) return NextResponse.json({ ok: false, error: "Unknown item" }, { status: 404 });
  if (isObjective(item.taskType)) return NextResponse.json({ ok: false, error: "This task is marked automatically." }, { status: 400 });

  if (!keyAvailable()) return NextResponse.json({ ok: true, available: false });

  const kind = isSpokenType(item.taskType) ? "SPEAKING" : "WRITING";
  const feature = aiFeatureFor(kind);
  const gate = await aiGate(user, kind, () => countAiScored(user.id, kind));
  if (!gate.ok) return NextResponse.json(gate.body, { status: gate.status });

  const { system, user: userMsg } = buildGradePrompt(item, response);
  let feedback = null;
  try {
    const msg = await getAnthropicClient().messages.create({
      model: MODELS.SONNET,
      max_tokens: 700,
      temperature: 0.2,
      system,
      messages: [{ role: "user", content: userMsg }],
    });
    await recordCost({ userId: user.id, feature, model: MODELS.SONNET, usage: { inputTokens: msg.usage.input_tokens, outputTokens: msg.usage.output_tokens }, success: true });
    feedback = parseFeedback(msg.content.map((b) => (b.type === "text" ? b.text : "")).join(""));
  } catch (e) {
    await recordCost({ userId: user.id, feature, model: MODELS.SONNET, usage: { inputTokens: 0, outputTokens: 0 }, success: false, errorMessage: e instanceof Error ? e.message : String(e) });
    await gate.release(); // RR-399 A3: the learner received nothing, so the free use is given back
    return NextResponse.json({ ok: true, available: false });
  }
  if (!feedback) {
    await gate.release();
    return NextResponse.json({ ok: true, available: false });
  }

  try {
    await prisma.hskAttempt.create({
      data: {
        userId: user.id, itemId: item.id, packVersion: BUNDLE.packVersion ?? "none", level: item.level, skill: item.skill,
        taskType: item.taskType, status: "EVALUATED", response: { text: response.slice(0, 6000) }, aiFeedback: feedback as unknown as object, readiness: feedback.band,
      },
    });
  } catch (e) {
    console.error("[hsk/grade] HskAttempt insert FAILED: the learner's history did not save", e);
  }
  return NextResponse.json({ ok: true, available: true, ...feedback, modelAnswer: item.modelAnswer ?? null });
}
