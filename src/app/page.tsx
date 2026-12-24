import type { Metadata } from "next";
import Link from "next/link";
import { HeroAccountLink } from "@/components/HeroAccountLink";
import { BySignIn } from "@/components/BySignIn";
import { TestimonialsSection } from "@/components/reviews/TestimonialsSection";
import { HEADLINE, LEVEL_FACTS } from "@/lib/hsk/facts";
import { LEVELS, SKILL_LABEL } from "@/lib/hsk/levels";
import { COMING_LINE, PACK_IN, countFor } from "@/lib/hsk/bundle";

export const revalidate = false;

export const metadata: Metadata = {
  title: { absolute: "AlmiChinese | HSK 3.0 Practice, Levels 1 to 6 and 7-9" },
  description:
    "Practice for HSK 3.0, the new HSK officially launched worldwide on 13 December 2026: HSK 1 to 6 and the HSK 7-9 paper. Exam facts from CTI's own site, with sources. Not affiliated with CTI.",
  alternates: { canonical: "/" },
};

// Every promise here is true TODAY. What depends on the content pack is worded from PACK_IN, so it cannot outrun the bundle.
const PROMISES = [
  { title: "HSK 3.0, not the old six-level HSK", detail: "HSK 1 to 6 as separate tests and HSK 7-9 as one paper, as CTI runs them now." },
  { title: "Facts with sources", detail: "Every number about the exam is read on CTI's own site and linked; what we could not confirm, we do not show." },
  { title: "Simplified characters, pinyin on or off", detail: "Tone-marked pinyin you can show or hide with one switch, and stroke-order practice for writing characters." },
  { title: "Estimates, never fake scores", detail: "Listening and reading are marked automatically; writing, speaking and translation get a model answer and AI feedback labelled an estimate." },
] as const;

const PRICING_LINES = [
  "Listening and reading practice, marked automatically",
  "Writing, speaking and translation with model answers and AI feedback, always an estimate, never an HSK score",
  "Character writing with stroke order",
  "Flat $15/month with one-click cancellation inside your account",
] as const;

// RR-495 · what a signed-in learner sees instead of the "Try free for 48 hours" offer (their 48 hours started at sign-up).
const COST_Q = "How much does AlmiChinese cost?";
const PRICE_SIGNED_IN = "$15/month unlocks writing, speaking, translation and unlimited AI feedback. Cancel anytime.";
const COST_SIGNED_IN =
  "$15/month. Cancel anytime. Listening and reading practice are open to every account; writing, speaking and translation with unlimited AI feedback are part of the subscription.";
const GO = { href: "/practice", label: "Go to your practice" };
const CTA_BTN =
  "inline-flex min-h-[48px] items-center justify-center rounded-full bg-almi-coral px-7 py-3 text-base font-semibold text-almi-ink hover:bg-almi-coral-deep";
const HERO_BTN = `${CTA_BTN} focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-almi-coral/30`;

const FAQ = [
  {
    q: "Is this the new HSK or the old one?",
    a: `The new one, HSK 3.0. ${HEADLINE.launch.text} ${HEADLINE.framework.text}`,
  },
  {
    q: "Which levels can I practise?",
    a: "HSK 1, 2, 3, 4, 5 and 6, each its own test, and HSK 7-9, which is one paper rated Below HSK 7, HSK 7, HSK 8 or HSK 9.",
  },
  {
    q: "Is speaking part of the test?",
    a: `${HEADLINE.speakingSeparate.text} In HSK 7-9, speaking and translation are parts of the one paper.`,
  },
  {
    q: "Are these real HSK questions?",
    a: "No. Every question, recording and model answer is original AlmiWorld material, written to match the published task types. Nothing is copied from real papers.",
  },
  {
    q: "Is my AlmiChinese result my HSK score?",
    a: "No. It is a practice estimate to guide your preparation. Only CTI issues HSK results.",
  },
  {
    q: COST_Q,
    a: "Try free for 48 hours, no card. Then $15/month. Cancel anytime. Listening and reading practice are open to every account. In your free 48 hours you can also practise writing, speaking and translation, with 1 AI-checked writing and 1 AI-checked speaking answer; unlimited AI feedback is part of the subscription.",
  },
] as const;

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
};

export default function Home() {
  return (
    <div className="flex flex-1 flex-col bg-almi-bg text-almi-text">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />

      {/* Hero */}
      <section className="relative isolate overflow-hidden bg-gradient-to-br from-almi-bg via-almi-bg to-almi-bg-peach px-6 pt-16 pb-20 sm:pt-20">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 z-0 h-96 w-96 rounded-full bg-almi-accent/20 blur-3xl" />
        <div className="relative z-10 mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-2">
          <div className="min-w-0">
            <p className="text-sm font-bold uppercase tracking-widest text-almi-accent-deep">AlmiChinese · HSK 3.0 practice</p>
            <h1 className="mt-4 text-balance text-4xl font-semibold leading-[1.08] text-almi-ink sm:text-5xl">
              Prepare for the new HSK, <span className="text-almi-coral">level by level.</span>
            </h1>
            <p className="mt-5 text-lg text-almi-text">
              {HEADLINE.launch.text} AlmiChinese follows it: <strong>HSK 1 to 6</strong> and the one <strong>HSK 7-9</strong> paper, with
              listening, reading, writing, speaking and translation where CTI tests them.
            </p>
            {!PACK_IN ? <p className="mt-4 rounded-xl border border-almi-accent/40 bg-almi-accent/10 px-4 py-3 text-sm text-almi-ink">{COMING_LINE}</p> : null}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <BySignIn
                signedOut={<Link href="/signup" className={HERO_BTN}>Try free for 48 hours</Link>}
                signedIn={<Link href={GO.href} className={HERO_BTN}>Continue practising</Link>}
              />
              <HeroAccountLink />
            </div>
            <p className="mt-4 text-sm text-almi-text-muted">
              <BySignIn
                signedOut={<>Try free for 48 hours, no card. Then $15/month · Cancel anytime · Original material, never copied</>}
                signedIn={<>{PRICE_SIGNED_IN} · Original material, never copied</>}
              />
            </p>
          </div>
          <div className="min-w-0 rounded-3xl border border-almi-bg-peach bg-almi-paper p-6 shadow-xl">
            <p className="text-xs font-bold uppercase tracking-wider text-almi-text-muted">HSK 3.0 levels</p>
            <ul className="mt-4 space-y-2">
              {LEVELS.map((l) => {
                const n = countFor(l.level);
                return (
                  <li key={l.level} className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                    <Link href={`/hsk-3-0/${l.slug}`} className="font-semibold text-almi-ink hover:underline">{l.name}</Link>
                    <span className="text-almi-text-muted">
                      {LEVEL_FACTS[l.level].totalItems} questions · {n ? `${n} to practise` : "practice coming"}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-4 text-xs text-almi-text-muted">
              Question counts are CTI&apos;s own (<Link href="/hsk-3-0" className="underline">sources</Link>).
            </p>
          </div>
        </div>
      </section>

      {/* What changed */}
      <section className="border-t border-almi-bg-peach bg-almi-paper px-6 py-16">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-center text-3xl font-semibold text-almi-ink">What changed with HSK 3.0</h2>
          <ul className="mt-6 space-y-3 text-base text-almi-text">
            {[HEADLINE.framework, HEADLINE.skills, HEADLINE.speakingSeparate, HEADLINE.level79].map((f) => (
              <li key={f.text}>
                {f.text}{" "}
                <a href={f.source} rel="noopener" className="text-xs text-almi-text-muted underline">Source</a>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-almi-text">
            We are not affiliated with CTI, and CTI does not endorse this site.{" "}
            <Link href="/hsk-3-0" className="font-semibold text-almi-coral-deep hover:underline">See every level&apos;s paper</Link>
          </p>
        </div>
      </section>

      {/* Levels and skills */}
      <section className="px-6 py-16">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-center text-3xl font-semibold text-almi-ink">Start from your level</h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {LEVELS.map((l) => (
              <div key={l.level} className="min-w-0 rounded-2xl border border-almi-bg-peach bg-almi-paper p-6">
                <h3 className="text-lg font-semibold text-almi-ink">{l.name}</h3>
                <p className="mt-2 text-sm text-almi-text">{l.skills.map((s) => SKILL_LABEL[s]).join(" · ")}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Promises */}
      <section className="border-t border-almi-bg-peach px-6 py-16">
        <div className="mx-auto max-w-4xl">
          <h2 className="text-center text-3xl font-semibold text-almi-ink">Honest practice</h2>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2">
            {PROMISES.map((p) => (
              <li key={p.title} className="flex items-start gap-3 rounded-2xl border border-almi-bg-peach bg-almi-paper p-5">
                <span aria-hidden className="mt-0.5 flex-shrink-0 select-none font-bold text-almi-teal">✓</span>
                <p className="text-sm text-almi-text">
                  <span className="font-semibold text-almi-ink">{p.title}</span>
                  {" — "}
                  {p.detail}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Pricing */}
      <section className="border-t border-almi-bg-peach bg-almi-paper px-6 py-16">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-3xl font-semibold text-almi-ink">Simple, honest pricing</h2>
          <p className="mt-3 text-xl font-semibold text-almi-ink">
            <BySignIn signedOut="Try free for 48 hours, no card. Then $15/month. Cancel anytime." signedIn={PRICE_SIGNED_IN} />
          </p>
          <ul className="mx-auto mt-6 max-w-xl space-y-2 text-left text-sm text-almi-text">
            {PRICING_LINES.map((line) => (
              <li key={line} className="flex items-start gap-2">
                <span aria-hidden className="mt-0.5 flex-shrink-0 select-none font-bold text-almi-teal">✓</span>
                <span>{line}</span>
              </li>
            ))}
          </ul>
          <p className="mx-auto mt-6 max-w-xl text-sm text-almi-text-muted">
            25% of AlmiChinese proceeds fund the Shamool Foundation&apos;s social mission — free primary-school education and daily hot meals for underprivileged children in Lahore, Pakistan.
          </p>
          <div className="mt-8">
            <BySignIn
              signedOut={<Link href="/signup" className={CTA_BTN}>Try free for 48 hours</Link>}
              signedIn={<Link href={GO.href} className={CTA_BTN}>{GO.label}</Link>}
            />
          </div>
          <p className="mt-4 text-sm text-almi-text-muted">
            <Link href="/pricing" className="underline hover:text-almi-ink">See full pricing</Link>
          </p>
        </div>
      </section>

      {/* FAQ */}
      <section className="px-6 py-16">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-center text-3xl font-semibold text-almi-ink">Common questions</h2>
          <dl className="mt-10 space-y-6">
            {FAQ.map((f) => (
              <div key={f.q} className="rounded-2xl border border-almi-bg-peach bg-almi-bg p-6">
                <dt className="text-lg font-semibold text-almi-ink">{f.q}</dt>
                <dd className="mt-2 text-sm text-almi-text">
                  {f.q === COST_Q ? <BySignIn signedOut={f.a} signedIn={COST_SIGNED_IN} /> : f.a}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <TestimonialsSection />

      {/* Final CTA */}
      <section className="border-t border-almi-bg-peach bg-almi-paper px-6 py-16">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-semibold text-almi-ink">Practise honestly. Walk in ready.</h2>
          <p className="mt-3 text-base text-almi-text">
            HSK 3.0 practice at your level, honest estimates, 100% original material.{" "}
            <BySignIn signedOut="Try free for 48 hours, no card. Then $15/month. Cancel anytime." signedIn={PRICE_SIGNED_IN} />
          </p>
          <div className="mt-8">
            <BySignIn
              signedOut={<Link href="/signup" className={CTA_BTN}>Try free for 48 hours</Link>}
              signedIn={<Link href={GO.href} className={CTA_BTN}>{GO.label}</Link>}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
