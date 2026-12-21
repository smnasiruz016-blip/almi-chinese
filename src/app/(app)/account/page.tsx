// Account page — plan, email status, the HSK level you are preparing for, and your practice so far.

import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { LEVELS, SKILL_LABEL, levelByCode } from "@/lib/hsk/levels";
import {
  getUserPlan,
  PLAN_DISPLAY_NAME,
  isProActive,
  isEmailVerified,
} from "@/lib/billing/plans";
import { ResendVerificationButton } from "@/components/ResendVerificationButton";
import { getMyReview } from "@/lib/reviews";
import { ReviewCard } from "@/components/reviews/ReviewCard";

async function setLevel(formData: FormData) {
  "use server";
  const user = await requireUser();
  const entry = levelByCode(String(formData.get("level") ?? ""));
  await prisma.user.update({ where: { id: user.id }, data: { targetLevel: entry ? entry.level : null } });
  redirect("/account?saved=1");
}

async function progressOf(userId: string) {
  try {
    const rows = await prisma.hskAttempt.groupBy({ by: ["level", "skill"], where: { userId }, _count: { _all: true }, _sum: { points: true, maxPoints: true } });
    return rows;
  } catch (e) {
    console.error("[account] progress read failed", e);
    return null;
  }
}

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string; upgraded?: string; saved?: string; }>;
}) {
  const user = await requireUser();
  const params = await searchParams;

  const currentLevel = user.targetLevel ?? "";
  const progress = await progressOf(user.id);
  const plan = getUserPlan(user);
  const proActive = isProActive(user);
  const verified = isEmailVerified(user);
  const myReview = await getMyReview();

  return (
    <div className="space-y-8">
      {params.welcome && (
        <div className="rounded-xl border border-almi-teal/30 bg-almi-teal/10 px-4 py-3 text-sm text-almi-ink">
          Welcome, {user.name ?? "friend"}. Check your inbox for the verification link.
        </div>
      )}
      {params.upgraded && (
        <div className="rounded-xl border border-almi-teal/30 bg-almi-teal/10 px-4 py-3 text-sm text-almi-ink">
          Subscription active. Everything is unlocked.
        </div>
      )}
      {params.saved && (
        <div className="rounded-xl border border-almi-teal/30 bg-almi-teal/10 px-4 py-3 text-sm text-almi-ink">
          Saved. Your practice now opens at the level you chose.
        </div>
      )}
            <header>
        <h1 className="text-3xl font-semibold text-almi-ink">Your account</h1>
        <p className="mt-1 text-sm text-almi-text-muted">{user.email}</p>
      </header>

      <section className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-almi-ink">Plan</h2>
        <p className="mt-1 text-sm text-almi-text">
          <span className="font-semibold">{PLAN_DISPLAY_NAME[plan]}</span>
          {user.subscriptionStatus && (
            <span className="ml-2 rounded-md bg-almi-bg-peach px-2 py-0.5 text-xs uppercase tracking-wide text-almi-ink">
              {user.subscriptionStatus}
            </span>
          )}
        </p>
        {user.subscriptionCurrentPeriodEnd && (
          <p className="mt-2 text-xs text-almi-text-muted">
            {user.subscriptionCancelAtPeriodEnd ? "Ends" : "Renews"}{" "}
            {new Date(user.subscriptionCurrentPeriodEnd).toLocaleDateString()}
          </p>
        )}

        <div className="mt-4 flex flex-wrap gap-3">
          {proActive ? (
            <form action="/api/billing/portal" method="POST">
              <button
                type="submit"
                className="inline-flex min-h-[40px] items-center justify-center rounded-md border border-almi-ink/15 bg-almi-paper px-4 py-2 text-sm font-semibold text-almi-ink hover:border-almi-coral"
              >
                Manage subscription
              </button>
            </form>
          ) : (
            <Link
              href="/pricing"
              className="inline-flex min-h-[40px] items-center justify-center bg-almi-coral px-4 py-2 text-sm font-semibold text-almi-ink hover:bg-almi-coral-deep"
              style={{ borderRadius: 6 }}
            >
              Unlock for $12/month
            </Link>
          )}
        </div>
        {!proActive && (
          <p className="mt-3 text-sm text-almi-text-muted">
            Listening and reading practice is open to every account. For the first 48 hours after sign-up (no card) you can
            also practise writing, speaking and translation, with 1 AI-checked writing and 1 AI-checked speaking answer. Unlock for
            $12/month for unlimited AI feedback; cancel anytime.
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-almi-ink">Email</h2>
        <p className="mt-1 text-sm text-almi-text">
          {user.email}{" "}
          {verified ? (
            <span className="ml-2 rounded-md bg-almi-teal/15 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-almi-teal">
              Verified
            </span>
          ) : (
            <span className="ml-2 rounded-md bg-almi-coral/15 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-almi-coral-deep">
              Not verified
            </span>
          )}
        </p>
        {!verified && (
          <>
            <p className="mt-3 text-sm text-almi-text-muted">
              Didn&apos;t get the link? Resend it — paid features stay locked until your email is verified.
            </p>
            <ResendVerificationButton email={user.email} />
          </>
        )}
      </section>

      <section className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-almi-ink">Which HSK level are you preparing for?</h2>
        <p className="mt-1 text-sm text-almi-text-muted">HSK 1 to 6 are separate tests; HSK 7-9 is one paper. You can change this any time.</p>
        <form action={setLevel} className="mt-4 flex flex-wrap items-center gap-3">
          <select
            name="level"
            defaultValue={currentLevel}
            className="min-h-[40px] w-full min-w-0 max-w-full rounded-md border border-almi-bg-peach bg-almi-bg px-3 py-2 text-sm text-almi-ink sm:w-auto"
          >
            <option value="">Not set</option>
            {LEVELS.map((l) => (
              <option key={l.level} value={l.level}>
                {l.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="inline-flex min-h-[40px] items-center justify-center rounded-md bg-almi-coral px-4 py-2 text-sm font-semibold text-almi-ink hover:bg-almi-coral-deep"
          >
            Save
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-almi-ink">Your practice so far</h2>
        {progress === null ? (
          <p className="mt-2 text-sm text-almi-text-muted">Your history could not be loaded just now.</p>
        ) : progress.length === 0 ? (
          <p className="mt-2 text-sm text-almi-text-muted">Nothing yet. Your answers will appear here, level by level.</p>
        ) : (
          <ul className="mt-3 space-y-1 text-sm text-almi-text">
            {progress.map((r) => (
              <li key={r.level + r.skill}>
                {levelByCode(r.level)?.name} · {SKILL_LABEL[r.skill as keyof typeof SKILL_LABEL] ?? "Characters"}: {r._count._all} answered
                {r._sum.maxPoints ? ` · ${r._sum.points ?? 0} of ${r._sum.maxPoints} marked right` : ""}
              </li>
            ))}
          </ul>
        )}
      </section>

      <ReviewCard initial={myReview} />

      <section className="rounded-2xl border border-almi-bg-peach bg-almi-bg p-6 text-center">
        <p className="text-sm text-almi-text">Ready to practise?</p>
        <Link
          href="/practice"
          className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-full bg-almi-coral px-6 py-3 text-sm font-semibold text-almi-ink hover:bg-almi-coral-deep"
        >
          Go to practice →
        </Link>
      </section>
    </div>
  );
}
