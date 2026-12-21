// HSK 3.0 at a glance: only facts read on CTI's own site, each with its source.
import Link from "next/link";
import type { Metadata } from "next";
import { HEADLINE, CHECKED_ON, LEVEL_FACTS, VOCAB_CONFIRMED } from "@/lib/hsk/facts";
import { LEVELS } from "@/lib/hsk/levels";

export const metadata: Metadata = {
  title: "HSK 3.0: the new HSK, level by level",
  description: "HSK 3.0, officially launched worldwide on 13 December 2026: HSK 1 to 6 and the HSK 7-9 paper, with the number of questions and minutes per part, from CTI's own site.",
  alternates: { canonical: "/hsk-3-0" },
};

const H = Object.values(HEADLINE);

export default function Hsk30Page() {
  return (
    <main className="mx-auto w-full max-w-4xl space-y-8 px-4 py-10 sm:px-6">
      <header>
        <p className="text-sm font-bold uppercase tracking-widest text-almi-accent-deep">HSK 3.0 · checked on CTI&apos;s site, {CHECKED_ON}</p>
        <h1 className="mt-2 text-4xl font-semibold text-almi-ink">The new HSK, level by level</h1>
      </header>
      <ul className="space-y-3">
        {H.map((f) => (
          <li key={f.text} className="text-almi-text">
            {f.text}{" "}
            <a href={f.source} rel="noopener" className="text-xs text-almi-text-muted underline">Source</a>
          </li>
        ))}
      </ul>
      <section>
        <h2 className="text-2xl font-semibold text-almi-ink">The papers</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {LEVELS.map((l) => {
            const f = LEVEL_FACTS[l.level];
            return (
              <li key={l.level}>
                <Link href={`/hsk-3-0/${l.slug}`} className="block rounded-2xl border border-almi-ink/10 bg-white p-4 hover:border-almi-teal">
                  <p className="text-lg font-semibold text-almi-ink">{l.name}</p>
                  <p className="text-sm text-almi-text">
                    {f.totalItems} questions · {f.totalMinutes} minutes{f.speaking ? " · plus a separate speaking test" : ""}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="text-sm text-almi-text">
        <h2 className="text-xl font-semibold text-almi-ink">Word lists</h2>
        <p className="mt-2">
          CTI&apos;s online syllabus lists {VOCAB_CONFIRMED.HSK1?.words} words for HSK 1{" "}
          <a href={VOCAB_CONFIRMED.HSK1?.source} rel="noopener" className="text-xs text-almi-text-muted underline">Source</a>. We show the
          counts for the other levels only once we have checked them against CTI&apos;s syllabus.
        </p>
      </section>
      <p className="text-xs text-almi-text-muted">AlmiChinese is not affiliated with CTI and is not endorsed by it.</p>
    </main>
  );
}
