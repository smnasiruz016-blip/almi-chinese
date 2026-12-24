// PRACTICE submit. Server-authoritative: the item and its key are loaded from the bundle by id; the client posts only
// { itemId, response, selfScore }. The key, explanation, model answer and the listening transcript are returned only AFTER the
// learner has answered. Productive answers here are self-rated (no AI); they need practice access (paid, or the free 48 hours).

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { hasPracticeAccess, lockedCopy } from "@/lib/billing/free-access";
import { prisma } from "@/lib/prisma";
import { BUNDLE, itemById } from "@/lib/hsk/bundle";
import { mark } from "@/lib/hsk/marking";
import { isObjective } from "@/lib/hsk/types";

export const runtime = "nodejs";

export async function POST(req: Request): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "Please log in." }, { status: 401 });

  let body: { itemId?: unknown; response?: unknown; selfScore?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid body" }, { status: 400 });
  }
  const item = typeof body.itemId === "string" ? itemById(body.itemId) : null;
  if (!item) return NextResponse.json({ ok: false, error: "Unknown item" }, { status: 404 });

  const objective = isObjective(item.taskType);
  if (!objective && !hasPracticeAccess(user)) {
    const c = lockedCopy(user);
    return NextResponse.json({ ok: false, error: `${c.title}. ${c.line}`, upgradeUrl: c.href }, { status: 402 });
  }

  const m = objective && item.answer ? mark(item.answer, body.response) : null;
  const selfScore = typeof body.selfScore === "string" ? body.selfScore.slice(0, 20) : null;
  const text = typeof body.response === "string" ? body.response.slice(0, 6000) : body.response;

  try {
    await prisma.hskAttempt.create({
      data: {
        userId: user.id,
        itemId: item.id,
        packVersion: BUNDLE.packVersion ?? "none",
        level: item.level,
        skill: item.skill,
        taskType: item.taskType,
        status: objective ? "SCORED" : "SELF_RATED",
        response: (text ?? null) as object,
        points: m ? m.points : null,
        maxPoints: m ? m.maxPoints : null,
        readiness: m ? (m.correct ? "CLEAR" : "BELOW") : null,
      },
    });
  } catch (e) {
    // RR-399 A1: the learner keeps the result if the database fails, but the failure is logged loudly, never swallowed.
    console.error("[hsk/submit] HskAttempt insert FAILED: the learner's history did not save", e);
  }

  return NextResponse.json({
    ok: true,
    points: m?.points ?? null,
    maxPoints: m?.maxPoints ?? null,
    correct: m?.correct ?? null,
    selfScore,
    answer: objective ? item.answer : null,
    explanation: item.explanation ?? null,
    modelAnswer: objective ? null : item.modelAnswer ?? null,
    transcript: item.audio ? item.audio.lines.map((l) => l.zh) : null,
  });
}
