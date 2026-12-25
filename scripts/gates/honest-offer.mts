// HONEST OFFER GATE (owner, 25 Dec 2026). A page may promise only what the code gives. RED when:
//   unlimited  any customer text says "unlimited" (also in Roman Urdu or Arabic)
//   numbers    a stated number of messages, answers or lessons is not the number the code enforces or serves
//   inside     the home page, the prices or the account page do not say what is inside, or promise practice that is not in the bundle
//   marking    the AI marking of answers can pass its daily limit (also with many requests at one moment), uses up conversation
//              messages, or its route calls the AI outside the limit
// No network, no database, no AI. Run: npx tsx scripts/gates/honest-offer.mts [--red]
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import * as cap from "../../src/teach/engine/cap";
import * as mark from "../../src/lib/hsk/mark-cap";
import * as inside from "../../src/lib/whats-inside";
import { STRINGS } from "../../src/teach/ui/strings";
import { PACK_IN } from "../../src/lib/hsk/bundle";
import { LESSONS } from "../../src/lib/teach/product";
import { buildGradePrompt } from "../../src/lib/hsk/productive";
import { PRICING_USD_PER_MTOK, MODELS } from "../../src/lib/ai/models";

const ROOT = process.cwd();
const walk = (d: string): string[] => readdirSync(d).flatMap((n) => { const f = join(d, n); return statSync(f).isDirectory() ? walk(f) : /\.tsx?$/.test(n) ? [f] : []; });
const noComments = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
type Store = cap.CapStore & { d: Map<string, { turns: number; units: number }> };
const store = (): Store => { const d: Store["d"] = new Map(); return {
  d,
  async reserve(u, day, units, maxT, maxU) { const r = d.get(u + day) ?? { turns: 0, units: 0 }; if (r.turns + 1 > maxT || r.units + units > maxU) return false; d.set(u + day, { turns: r.turns + 1, units: r.units + units }); return true; },
  async settle(u, day, res, real, back) { const r = d.get(u + day)!; d.set(u + day, { turns: r.turns - (back ? 1 : 0), units: r.units - res + real }); },
  async used(u, day) { return d.get(u + day) ?? { turns: 0, units: 0 }; },
}; };
const world = () => ({
  files: Object.fromEntries(walk(join(ROOT, "src")).map((f) => [relative(ROOT, f).replace(/\\/g, "/"), readFileSync(f, "utf8")])) as Record<string, string>,
  text: { ...inside } as Record<string, unknown>, strings: JSON.parse(JSON.stringify(STRINGS)) as Record<string, Record<string, string>>,
  markCap: { ...mark.MARK_CAP } as cap.DailyCap, underCap: cap.underCap, store,
});
type World = ReturnType<typeof world>;

async function check(w: World): Promise<string[]> {
  const bad: string[] = [], need = (part: string, ok: unknown, m: string) => { if (!ok) bad.push(`${part}: ${m}`); };
  const said = [...Object.entries(w.text).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : Array.isArray(v) ? v.map((x) => [k, String(x)]) : [])), ...Object.entries(w.strings).flatMap(([l, s]) => Object.entries(s).filter(([, v]) => typeof v === "string").map(([k, v]) => [`${l}.${k}`, v]))];

  const NO_LIMIT = /unlimited|without limit|no limit|be[- ]?had|la[- ]?mehdood|غير محدود|بلا حدود/i;
  for (const [f, t] of Object.entries(w.files)) if (!/^src\/(app\/admin|lib\/admin|lib\/auth)\//.test(f)) { const m = NO_LIMIT.exec(noComments(t)); need("unlimited", !m, `${f} says "${m?.[0]}"`); }
  for (const [k, v] of said) need("unlimited", !NO_LIMIT.test(v), `${k} says "${v}"`);

  const lessons = LESSONS.lessons.filter((l) => l.kind !== "review").length;
  const nums = (re: RegExp, right: number, what: string) => { for (const [k, v] of said) for (const m of v.matchAll(re)) need("numbers", Number(m[1]) === right, `${k} says ${m[1]} ${what}, the code gives ${right}`); };
  nums(/(\d+)\s+(?:messages|paighaam|رسالة)/g, cap.DAILY_TURNS, "messages a day");
  nums(/(\d+) answers a day/g, w.markCap.turns, "marked answers a day");
  nums(/(\d+)\s+(?:HSK 1 )?lessons/g, lessons, "lessons");
  for (const l of ["en", "ur-Latn", "ar"]) need("numbers", (w.strings[l]?.pro ?? "").includes(String(cap.DAILY_TURNS)), `${l}: the note about the paid plan does not say the daily limit`);
  // a number written by hand in a page would not follow the code
  for (const [f, t] of Object.entries(w.files)) if (/^src\/(app|components)\//.test(f)) { const m = /\d+ (?:messages|answers) a day|\d+ (?:HSK 1 )?lessons/.exec(noComments(t)); need("numbers", !m, `${f} writes "${m?.[0]}" by hand`); }

  const home = w.files["src/app/page.tsx"], pricing = w.files["src/app/pricing/page.tsx"], account = w.files["src/app/(app)/account/page.tsx"];
  need("inside", /const INSIDE = \[LESSONS_LINE, PLACEMENT_LINE, LANGUAGES_LINE, TALK_LINE\]/.test(home) && /INSIDE\.map\(/.test(home), "the home page does not say what is inside now");
  need("inside", /PLAN_LINES\.map\(/.test(home) && /features=\{PLAN_LINES\}/.test(pricing) && /\{COST_SIGNED_IN\}/.test(account), "the home page, the prices or the account page have their own list");
  const pages = ["src/app/page.tsx", "src/app/pricing/page.tsx", "src/app/(app)/account/page.tsx", "src/app/(auth)/signup/page.tsx", "src/app/layout.tsx"].map((f) => [f, noComments(w.files[f]).split("\n").filter((l) => !/PACK_IN \?/.test(l)).join("\n")]);
  const PRACTICE = /listening and reading practice|model answers?\b|AI[- ](?:feedback|marking|checked)|stroke[- ]order/i;
  if (!PACK_IN) { for (const [k, v] of [...pages, ...said.filter(([k]) => k !== "MARKS_LINE")]) { const m = PRACTICE.exec(v); need("inside", !m, `${k} promises "${m?.[0]}", but no practice question is in the bundle`); } }

  const now = Date.UTC(2026, 11, 25, 12), C = w.markCap, rates = PRICING_USD_PER_MTOK[MODELS.SONNET];
  const s = w.store(); let calls = 0;
  const burst = await Promise.all(Array.from({ length: 60 }, () => w.underCap(s, "u", now, 10, async () => { calls++; await new Promise((r) => setTimeout(r, 1)); return { value: "ok", realUnits: 5 }; }, C)));
  need("marking", calls === mark.DAILY_MARKS && burst.filter((r) => !r.ok).length === 60 - mark.DAILY_MARKS, `60 answers at one moment: ${calls} were marked, the limit is ${mark.DAILY_MARKS}`);
  need("marking", (await s.used("u", cap.utcDay(now))).turns === 0, "marking uses up the learner's conversation messages");
  let talks = 0; for (let i = 0; i < 40; i++) if ((await cap.underCap(s, "u", now, 10, async () => ({ value: "ok", realUnits: 5 }))).ok) talks++;
  need("marking", talks === cap.DAILY_TURNS, `after a day of marking only ${talks} of ${cap.DAILY_TURNS} conversation messages are left`);
  need("marking", (await w.underCap(s, "u", now + 86_400_000, 10, async () => ({ value: "ok", realUnits: 5 }), C)).ok, "marking does not open again the next day");
  const item = { level: "HSK7_9", skill: "WRITING", taskType: "WRITING_ESSAY", instruction: { en: "Write." }, criteria: ["content", "language"] } as never;
  const p = buildGradePrompt(item, "测".repeat(20_000)), most = cap.ceilingUnits(rates, cap.bytes(p.system) + cap.bytes(p.user), mark.MARK_MAX_TOKENS);
  need("marking", most <= C.units, `the longest answer may cost ${most} units, more than the day's ${C.units}, so it could never be marked`);
  // a usual answer: 200 characters; about 800 tokens in and 300 out (the feedback asked for is a few short sentences)
  const q = buildGradePrompt(item, "测".repeat(200)), usual = cap.ceilingUnits(rates, cap.bytes(q.system) + cap.bytes(q.user), mark.MARK_MAX_TOKENS), real = ((800 * rates.input + 300 * rates.output) / 1_000_000) * cap.UNITS_PER_DOLLAR;
  need("marking", (mark.DAILY_MARKS - 1) * real + usual <= C.units, `usual answers reach the money limit before ${mark.DAILY_MARKS} are marked`);
  need("marking", ((cap.DAILY_UNITS + C.units) / cap.UNITS_PER_DOLLAR) * 31 < 15 * 0.5, "a month at both limits costs more than half of $15");
  const route = noComments(w.files["src/app/api/hsk/grade/route.ts"]), at = route.indexOf("underCap<AiFeedback>(capStore, user.id"), call = route.indexOf("messages.create(");
  need("marking", at > 0 && call > at && route.indexOf("}, MARK_CAP);") > call && /maxRetries: 0/.test(route) && /!marked\.ok[\s\S]{0,60}gate\.release\(\)[\s\S]{0,120}status: 429/.test(route), "the marking route calls the AI outside its daily limit");
  for (const [f, t] of Object.entries(w.files)) if (/messages\.(create|stream|parse)\(/.test(noComments(t)) && !["src/app/api/hsk/grade/route.ts", "src/lib/teach/ai.ts"].includes(f)) need("marking", false, `${f} calls the AI and has no daily limit`);
  need("marking", /up to \{DAILY_MARKS\} answers a day/.test(w.files["src/components/hsk/ItemRunner.tsx"]) && mark.MARKS_USED.includes(`${mark.DAILY_MARKS} answers a day`), "the learner is not told the limit");
  return bad;
}

const clean = await check(world());
if (!process.argv.includes("--red")) {
  clean.slice(0, 30).forEach((e) => console.log(`FAIL ${e}`));
  console.log(clean.length ? `HONEST OFFER GATE FAIL (${clean.length})` : `HONEST OFFER GATE PASS (${inside.LESSON_COUNT} lessons, ${cap.DAILY_TURNS} messages and ${mark.DAILY_MARKS} marked answers a day)`);
  process.exit(clean.length ? 1 : 0);
}
if (clean.length) { console.log(`HONEST OFFER --red: FAIL, the clean run is not green: ${clean[0]}`); process.exit(1); }
const src = (w: World, f: string, a: string | RegExp, b: string) => { const t = w.files[f].replace(a, b); if (t === w.files[f]) throw new Error(`plant did not change ${f}`); w.files[f] = t; };
const G = "src/app/api/hsk/grade/route.ts";
const PLANTS: [string, string, (w: World) => void][] = [
  ["unlimited AI feedback is back on the price page", "unlimited", (w) => src(w, "src/app/pricing/page.tsx", "the AI conversation practice.", "unlimited AI feedback.")],
  ["unlimited in the note of the free 48 hours", "unlimited", (w) => src(w, "src/lib/billing/free-access.ts", /for AI marking of up to[^`]*/, "for unlimited AI feedback.")],
  ["unlimited in Arabic", "unlimited", (w) => { w.strings.ar.pro += " غير محدود"; }],
  ["50 messages a day", "numbers", (w) => { w.text.TALK_LINE = "AI conversation practice: up to 50 messages a day"; }],
  ["Roman Urdu promises 40 messages", "numbers", (w) => { w.strings["ur-Latn"].pro = w.strings["ur-Latn"].pro.replace("20", "40"); }],
  ["the Arabic note has no limit", "numbers", (w) => { w.strings.ar.pro = w.strings.ar.pro.replace(/: حتى[^.]*/, ""); }],
  ["30 lessons", "numbers", (w) => { w.text.LESSONS_LINE = "30 HSK 1 lessons with audio"; }],
  ["a page writes its own number", "numbers", (w) => { w.files["src/app/page.tsx"] += '\nconst x = "up to 20 messages a day";'; }],
  ["the home page no longer says what is inside", "inside", (w) => src(w, "src/app/page.tsx", "INSIDE.map(", "[].map(")],
  ["the price page has its own list again", "inside", (w) => src(w, "src/app/pricing/page.tsx", "features={PLAN_LINES}", 'features={["Model answers"]}')],
  ["listening practice is promised with no question in", "inside", (w) => { w.text.COST_SIGNED_IN = "Listening and reading practice are open to every account."; }],
  ["the limit reads first and adds later (race)", "marking", (w) => { w.store = () => { const s = store(), r = s.reserve; s.reserve = async (...a) => { const u = await s.used(a[0], a[1]); if (u.turns + 1 > a[3] || u.units + a[2] > a[4]) return false; await new Promise((x) => setTimeout(x, 1)); return r(a[0], a[1], a[2], Infinity, Infinity); }; return s; }; }],
  ["marking shares the row of the conversation", "marking", (w) => { delete w.markCap.kind; }],
  ["no limit on marking", "marking", (w) => { w.underCap = (async (_s: unknown, _u: unknown, _n: unknown, _x: unknown, call: () => Promise<{ value: unknown }>) => ({ ok: true, value: (await call()).value, left: 9 })) as never; }],
  ["the route forgets the limit", "marking", (w) => src(w, G, "}, MARK_CAP);", "});")],
  ["a second route marks without a limit", "marking", (w) => { w.files["src/app/api/hsk/mark2/route.ts"] = "await client.messages.create({});"; }],
  ["the learner is not told", "marking", (w) => src(w, "src/components/hsk/ItemRunner.tsx", "up to {DAILY_MARKS} answers a day", "available")],
];
let blind = 0;
for (const [name, part, plant] of PLANTS) { const w = world(); plant(w); const hit = (await check(w)).find((x) => x.startsWith(`${part}:`)); if (!hit) { blind++; console.log(`BLIND ${name}`); } else if (process.argv.includes("--show")) console.log(`CAUGHT ${name} → ${hit.slice(0, 150)}`); }
console.log(blind ? `HONEST OFFER --red: FAIL, ${blind} not caught` : `HONEST OFFER --red: all ${PLANTS.length} planted faults caught`);
process.exit(blind ? 1 : 0);
