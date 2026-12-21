// Choose a level. Counts come from the served bundle; with no pack in, every level says the practice is coming.
import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { LEVELS, levelByCode } from "@/lib/hsk/levels";
import { COMING_LINE, PACK_IN, countFor } from "@/lib/hsk/bundle";
import { PinyinToggle } from "@/components/hsk/PinyinToggle";

export const metadata: Metadata = { title: "Practice", robots: { index: false } };

export default async function PracticePage() {
  const user = await requireUser();
  const target = levelByCode(user.targetLevel);
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold text-almi-ink">Choose your HSK level</h1>
          <p className="mt-1 text-almi-text">
            HSK 3.0: HSK 1 to 6 are separate tests; HSK 7-9 is one paper.
            {target ? ` You are preparing for ${target.name}.` : ""}
          </p>
        </div>
        <PinyinToggle />
      </header>
      {!PACK_IN ? (
        <p className="rounded-2xl border border-almi-accent/40 bg-almi-accent/10 px-4 py-4 text-sm text-almi-ink">{COMING_LINE}</p>
      ) : null}
      <ul className="grid gap-4 sm:grid-cols-2">
        {LEVELS.map((l) => {
          const n = countFor(l.level);
          return (
            <li key={l.level}>
              <Link href={`/practice/${l.slug}`} className="block rounded-2xl border border-almi-ink/10 bg-white p-5 shadow-sm hover:border-almi-teal">
                <p className="text-xl font-semibold text-almi-ink">{l.name}</p>
                <p className="mt-1 text-sm text-almi-text">{l.skills.map((s) => s.charAt(0) + s.slice(1).toLowerCase()).join(" · ")}</p>
                <p className="mt-2 text-sm font-semibold text-almi-teal">{n ? `${n} practice question${n === 1 ? "" : "s"}` : "Coming"}</p>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
