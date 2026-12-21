// One level + skill. Listening and reading are open to every signed-in learner; writing, speaking and translation need
// practice access (paid, or the free 48 hours), exactly as the newest forks. "characters" is the stroke-order practice.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { hasPracticeAccess } from "@/lib/billing/free-access";
import { levelBySlug, skillFromSlug, SKILL_LABEL, SKILL_ZH, isObjectiveSkill } from "@/lib/hsk/levels";
import { COMING_LINE, itemsFor, charactersFor, toClient } from "@/lib/hsk/bundle";
import { FreeTimeBanner } from "@/components/FreeTimeBanner";
import { ItemRunner } from "@/components/hsk/ItemRunner";
import { StrokePractice } from "@/components/hsk/StrokePractice";
import { PinyinToggle } from "@/components/hsk/PinyinToggle";

export default async function SkillPage({ params }: { params: Promise<{ level: string; skill: string }> }) {
  const user = await requireUser();
  const { level: ls, skill: ss } = await params;
  const level = levelBySlug(ls);
  if (!level) notFound();

  const crumbs = (
    <p className="text-xs font-bold uppercase tracking-wider text-almi-accent-deep">
      <Link href="/practice" className="hover:underline">Practice</Link> ·{" "}
      <Link href={`/practice/${level.slug}`} className="hover:underline">{level.name}</Link>
    </p>
  );

  if (ss === "characters") {
    if (!level.characters) notFound();
    const chars = charactersFor(level.level);
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">{crumbs}<h1 className="mt-1 text-3xl font-semibold text-almi-ink">Character writing</h1></div>
          <PinyinToggle />
        </header>
        {chars.length ? <StrokePractice chars={chars} /> : <p className="rounded-2xl border border-almi-accent/40 bg-almi-accent/10 px-4 py-4 text-sm text-almi-ink">{COMING_LINE}</p>}
      </div>
    );
  }

  const skill = skillFromSlug(ss);
  if (!skill || !level.skills.includes(skill)) notFound();
  const objective = isObjectiveSkill(skill);
  if (!objective && !hasPracticeAccess(user)) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        {crumbs}
        <h1 className="text-3xl font-semibold text-almi-ink">{SKILL_LABEL[skill]}</h1>
        <FreeTimeBanner user={user} />
      </div>
    );
  }
  const items = itemsFor(level.level, skill).map(toClient);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          {crumbs}
          <h1 className="mt-1 text-3xl font-semibold text-almi-ink">
            {SKILL_LABEL[skill]} <span lang="zh-CN" className="zh text-2xl font-normal text-almi-text-muted">{SKILL_ZH[skill]}</span>
          </h1>
        </div>
        <PinyinToggle />
      </header>
      {!objective ? <FreeTimeBanner user={user} ai={skill === "SPEAKING" ? "SPEAKING" : "WRITING"} /> : null}
      {items.length ? <ItemRunner items={items} /> : <p className="rounded-2xl border border-almi-accent/40 bg-almi-accent/10 px-4 py-4 text-sm text-almi-ink">{COMING_LINE}</p>}
      <p className="text-xs text-almi-text-muted">Original AlmiChinese practice. Every result here is a practice estimate, not an HSK score.</p>
    </div>
  );
}
