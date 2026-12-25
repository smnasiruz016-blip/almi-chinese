// The teacher's API: profile, placement, exercise, review, talk. Everything is decided on the server from the served bundle; the
// browser sends only ids and answers. Only `talk` can cost money, and it runs inside the learner's daily cap (src/lib/teach/ai.ts).
import { NextResponse } from "next/server";
import { hasPracticeAccess, lockedCopy } from "@/lib/billing/free-access";
import { hasPaidAccess } from "@/lib/billing/plans";
import { talk, teacherReady } from "@/lib/teach/ai";
import { LESSONS, REVIEW_ID, TEACH, backTo, clientPlacement, labelOf, lessonById } from "@/lib/teach/product";
import { teachUser } from "@/lib/teach/guest";
import { isCefr, isReviewWord, isUi, lessonStates, profileOf, recordExercise, recordResults, saveProfile, wordStates } from "@/lib/teach/store";
import { joined, markExercise } from "@/teach/engine/mark";
import { isOpen, weakIds } from "@/teach/engine/path";
import { placedCode, placementStep, starterFor, type PlacementAnswer } from "@/teach/engine/placement";
import { cleanTurns, talkResults } from "@/teach/engine/talk";
import type { Lesson } from "@/teach/engine/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const no = (status: number, reason: string, extra: object = {}) => NextResponse.json({ ok: false, reason, ...extra }, { status });
const yes = (data: object) => NextResponse.json({ ok: true, ...data });

export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }): Promise<NextResponse> {
  const { action } = await params;
  const user = await teachUser();
  if (!user) return no(401, "LOGIN");
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return no(400, "BODY"); }
  if (!b || typeof b !== "object") return no(400, "BODY");

  try {
    if (action === "profile") {
      if (b.ui !== undefined && !isUi(b.ui)) return no(400, "BODY");
      if (b.start !== undefined && !isCefr(b.start)) return no(400, "BODY");
      await saveProfile(user.id, { ...(isUi(b.ui) ? { uiLang: b.ui } : {}), ...(isCefr(b.start) ? { startLevel: b.start, placedBy: "CHOSEN" as const } : {}) });
      return yes({});
    }

    if (action === "placement") {
      const policy = LESSONS.placementPolicy;
      if (!policy || !LESSONS.placement.length) return no(404, "COMING");
      const answers = (Array.isArray(b.answers) ? b.answers : []).slice(0, 100)
        .filter((a): a is PlacementAnswer => !!a && typeof a.id === "string" && (a.choice === null || Number.isInteger(a.choice)));
      const s = placementStep(LESSONS.placement, policy, answers);
      if (!s.done) return yes({ done: false, level: TEACH.placementLevelName(s.level), items: s.items.map(clientPlacement) });
      const start = TEACH.startAfter(s.passed), first = starterFor(LESSONS.placement, policy, answers);
      await saveProfile(user.id, { startLevel: start ?? placedCode(s.passed), placedBy: "TEST" });
      return yes({ done: true, message: policy.results[s.passed], offer: start || !REVIEW_ID ? null : { text: policy.offerReview, id: REVIEW_ID }, ...(first ? { starter: { message: first.message, text: first.offer, id: first.lesson } } : {}), right: s.right, asked: s.asked });
    }

    // everything below is practice: paid, or the free 48 hours
    if (!hasPracticeAccess(user)) { const c = lockedCopy(user); return no(402, "LOCKED", { error: `${c.title}. ${c.line}`, href: c.href }); }

    if (action === "review") {
      if (typeof b.id !== "string" || typeof b.right !== "boolean" || !isReviewWord(b.id)) return no(400, "BODY");
      await recordResults(user.id, [{ id: b.id, right: b.right }]);
      return yes({});
    }

    if (action !== "exercise" && action !== "talk") return no(404, "ACTION");
    const lesson = typeof b.lesson === "string" ? lessonById(b.lesson) : null;
    if (!lesson) return no(404, "LESSON");
    if (!(await mayOpen(user.id, lesson))) return no(403, "NOT_OPEN");

    if (action === "exercise") {
      const e = lesson.exercises.find((x) => x.id === b.exercise);
      if (!e) return no(404, "EXERCISE");
      const right = markExercise(e, b.response, TEACH.spaced);
      await recordResults(user.id, e.tests.map((id) => ({ id, right })));
      const p = await recordExercise(user.id, lesson, e.id, right);
      const answer = e.type === "CHOICE" ? e.options[e.correct] : { text: e.type === "ORDER" ? joined(e.order.map((i) => e.pieces[i].text), TEACH.spaced) : e.accepted[0] };
      return yes({ right, answer, heard: e.hear ?? null, why: e.why, back: right ? [] : backTo(e), done: p.done });
    }

    // talk
    if (!hasPaidAccess(user)) return no(402, "PRO", { href: "/pricing" });
    if (!teacherReady()) return no(503, "NO_AI");
    if (typeof b.message !== "string" || !b.message.trim()) return no(400, "BODY");
    const { ui } = await profileOf(user.id);
    const weak = weakIds(await wordStates(user.id)).flatMap((id) => { const label = labelOf(id); return label ? [{ id, label }] : []; }).slice(0, 5);
    const r = await talk(user.id, lesson, ui, weak, cleanTurns(b.turns), b.message);
    if (!r.ok) return no(429, "CAP");
    if (!r.value) return no(502, "TRY_AGAIN", { left: r.left });
    try { await recordResults(user.id, talkResults(r.value)); } catch (e) { console.error("[teach/talk] the learner's mistakes were not saved", e); }
    const { say, reading, meaning, corrections } = r.value;
    return yes({ say, reading, meaning, corrections: corrections.map(({ said, better, why }) => ({ said, better, why })), left: r.left });
  } catch (e) {
    // a database failure lands here BEFORE any AI call (the cap could not be checked), so it can never cost money
    console.error(`[teach/${action}] failed`, e);
    return no(503, "TRY_AGAIN");
  }
}

async function mayOpen(userId: string, lesson: Lesson): Promise<boolean> {
  const [p, done] = await Promise.all([profileOf(userId), lessonStates(userId)]);
  return isOpen(LESSONS.lessons, p.start ?? "A1", done, lesson, p.above);
}
