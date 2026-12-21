// One level: its skills with live counts from the bundle, the CTI paper shape, and character practice where there is writing.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { hasPaidAccess } from "@/lib/billing/plans";
import { isTasteActive } from "@/lib/billing/taste";
import { aiBadge } from "@/lib/billing/ai-badge";
import { levelBySlug, SKILL_LABEL, SKILL_ZH, skillSlug, isObjectiveSkill } from "@/lib/hsk/levels";
import { COMING_LINE, countFor, charactersFor } from "@/lib/hsk/bundle";
import { countAiScored } from "@/lib/hsk/productive";
import { FreeTimeBanner } from "@/components/FreeTimeBanner";

export default async function LevelPage({ params }: { params: Promise<{ level: string }> }) {
  const user = await requireUser();
  const { level: slug } = await params;
  const level = levelBySlug(slug);
  if (!level) notFound();

  const paid = hasPaidAccess(user);
  const taste = isTasteActive(user);
  const used = { WRITING: paid ? 0 : await countAiScored(user.id, "WRITING"), SPEAKING: paid ? 0 : await countAiScored(user.id, "SPEAKING") };
  const total = countFor(level.level);
  const chars = charactersFor(level.level);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-wider text-almi-accent-deep">
          <Link href="/practice" className="hover:underline">Practice</Link> · {level.name}
        </p>
        <h1 className="mt-1 text-3xl font-semibold text-almi-ink">{level.name}</h1>
        <p className="mt-1 text-sm text-almi-text">
          <Link href={`/hsk-3-0/${level.slug}`} className="font-semibold text-almi-coral-deep hover:underline">How CTI sets the {level.name} paper</Link>
        </p>
      </header>
      <FreeTimeBanner user={user} />
      {total === 0 ? <p className="rounded-2xl border border-almi-accent/40 bg-almi-accent/10 px-4 py-4 text-sm text-almi-ink">{COMING_LINE}</p> : null}
      <ul className="grid gap-4 sm:grid-cols-2">
        {level.skills.map((s) => {
          const n = countFor(level.level, s);
          const kind = s === "SPEAKING" ? "SPEAKING" : "WRITING";
          const badge = isObjectiveSkill(s) ? null : aiBadge({ paid, tasteActive: taste, kind, used: used[kind] });
          return (
            <li key={s}>
              <Link href={`/practice/${level.slug}/${skillSlug(s)}`} className="block rounded-2xl border border-almi-ink/10 bg-white p-5 shadow-sm hover:border-almi-teal">
                <p className="text-lg font-semibold text-almi-ink">
                  {SKILL_LABEL[s]} <span lang="zh-CN" className="zh font-normal text-almi-text-muted">{SKILL_ZH[s]}</span>
                </p>
                <p className="mt-1 text-sm text-almi-text">{isObjectiveSkill(s) ? "Marked automatically" : "Model answer, and AI feedback as an estimate"}</p>
                <p className="mt-2 text-sm font-semibold text-almi-teal">{n ? `${n} question${n === 1 ? "" : "s"}` : "Coming"}</p>
                {badge ? <p className="mt-1 text-xs font-semibold text-almi-accent-deep">{badge.label}</p> : null}
              </Link>
            </li>
          );
        })}
        {level.characters ? (
          <li>
            <Link href={`/practice/${level.slug}/characters`} className="block rounded-2xl border border-almi-ink/10 bg-white p-5 shadow-sm hover:border-almi-teal">
              <p className="text-lg font-semibold text-almi-ink">
                Character writing <span lang="zh-CN" className="zh font-normal text-almi-text-muted">汉字</span>
              </p>
              <p className="mt-1 text-sm text-almi-text">Stroke order, then write each character yourself</p>
              <p className="mt-2 text-sm font-semibold text-almi-teal">{chars.length ? `${chars.length} characters` : "Coming"}</p>
            </Link>
          </li>
        ) : null}
      </ul>
    </div>
  );
}
