import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { LEVELS, levelBySlug } from "@/lib/hsk/levels";
import { HEADLINE } from "@/lib/hsk/facts";
import { PaperTable } from "@/components/hsk/PaperTable";

export function generateStaticParams() {
  return LEVELS.map((l) => ({ level: l.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ level: string }> }): Promise<Metadata> {
  const l = levelBySlug((await params).level);
  if (!l) return {};
  return {
    title: `${l.name} (HSK 3.0): questions and timing`,
    description: `${l.name} in HSK 3.0: ${l.facts.totalItems} questions in ${l.facts.totalMinutes} minutes, part by part, from CTI's own site.`,
    alternates: { canonical: `/hsk-3-0/${l.slug}` },
  };
}

export default async function LevelFactsPage({ params }: { params: Promise<{ level: string }> }) {
  const level = levelBySlug((await params).level);
  if (!level) notFound();
  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-10 sm:px-6">
      <p className="text-xs font-bold uppercase tracking-wider text-almi-accent-deep">
        <Link href="/hsk-3-0" className="hover:underline">HSK 3.0</Link> · {level.name}
      </p>
      <h1 className="text-4xl font-semibold text-almi-ink">{level.name}</h1>
      {level.level === "HSK7_9" ? (
        <p className="text-almi-text">
          {HEADLINE.level79.text}{" "}
          <a href={HEADLINE.level79.source} rel="noopener" className="text-xs text-almi-text-muted underline">Source</a>
        </p>
      ) : null}
      <PaperTable level={level} />
      <p>
        <Link href={`/practice/${level.slug}`} className="font-semibold text-almi-coral-deep hover:underline">Practise {level.name}</Link>
      </p>
    </main>
  );
}
