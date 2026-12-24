// LESSON IMPORTER. Reads the teacher part of the verified pack and writes the ONE served lesson bundle, src/data/teach/bundle.json.
//   npx tsx scripts/teach/import-lessons.mts [--pack=<dir>] [--out=<dir>] [--dry-run]      default: C:/Projects/_handoffs/factory/AlmiChinese/pack2026/teach
// The whole pack is refused on any error (src/teach/engine/validate.ts). Format: pack2026/README.md, part "teach".
// MORE LESSONS: add them to a1.json (and new names or grammar forms to declared.json), raise packVersion, run the steps. No code change;
// clips that exist are kept. scripts/teach/unit4.test.mts proves it. --out is for that test: everything is read and written there.
// The author writes no clip ids: this file gives every spoken text its clip. Steps:
//   1. run this → scripts/teach/audio/jobs.json (nothing is served yet: lessons need their clips)
//   2. python scripts/audio/render-edge.py --jobs scripts/teach/audio/jobs.json --out-dir public/teach/audio --report scripts/teach/audio/renders.json
//   3. python scripts/audio/ear-check.py --jobs scripts/teach/audio/jobs.json --renders scripts/teach/audio/renders.json --out-dir public/teach/audio --report scripts/teach/audio/ear-check.json
//      python scripts/audio/one-syllable.py --jobs … --renders … --report … --sounds <pack>/hsk30_vocab_index.json, then again with --merge: one-syllable words
//      python scripts/audio/near-choice.py (same options, then --merge): other short words and near-misses such as 您/你; it also judges 们
//   4. run this again → the bundle is written, only when EVERY clip passed
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ERHUA_VOICE, ERHUA_WORD_RATE, ONE_SYLLABLE_RATE, TEACH, TEACH_VOICES, VOICE_PITCH, WORD_FROM, WORD_RATE, WORD_VOICE, hasErhua, namedUnits, talkVoice } from "../../src/lib/teach/product";
import { validateTeach } from "../../src/teach/engine/validate";
import type { Explain, Lesson, PlacementItem, PlacementPolicy, Target, TeachBundle } from "../../src/teach/engine/types";
import { checkDeclared, checkWords, declaredWords, type DeclaredFile } from "./words";

const PACK = process.argv.find((a) => a.startsWith("--pack="))?.slice(7) ?? "C:/Projects/_handoffs/factory/AlmiChinese/pack2026/teach", DRY = process.argv.includes("--dry-run"), OUT = process.argv.find((a) => a.startsWith("--out="))?.slice(6) ?? ".";
const die = (m: string): never => { console.error(`IMPORT REFUSED: ${m}`); process.exit(1); };
const j = <T,>(p: string): T => { try { return JSON.parse(readFileSync(p, "utf8")) as T; } catch (e) { return die(`${p}: ${(e as Error).message}`); } };
const opt = <T,>(p: string): T | null => (existsSync(p) ? j<T>(p) : null);

if (!existsSync(join(PACK, "manifest.json"))) die(`no manifest.json in ${PACK} (the lessons have not arrived; the bundle stays empty and the site says lessons are coming)`);
const man = j<{ packVersion: string; lessons: string[]; placement: string; placementPolicy: string; declared: string; examLevels?: TeachBundle["examLevels"] }>(join(PACK, "manifest.json"));
if (!/^\d{4}-\d{2}-\d{2}[.-]\w+$/.test(man.packVersion ?? "")) die('manifest.packVersion must look like "2026-12-28.1"');
const lessons = man.lessons.flatMap((f) => j<Lesson[]>(join(PACK, f))), placement = j<PlacementItem[]>(join(PACK, man.placement));
if (!man.placementPolicy || !man.declared) die("manifest.json must name the files placementPolicy and declared");
const declared = j<DeclaredFile>(join(PACK, man.declared)), policy = readPolicy(j(join(PACK, man.placementPolicy)));

/** The pack's policy file → what the engine needs. Every message is used exactly as written; a missing one stops the import. */
function readPolicy(p: { levels: string[]; itemsPerLevel: number; passRule: string; messages: Record<string, Explain> }): PlacementPolicy {
  const rule = /at least (\d+) of its (\d+)/.exec(p.passRule ?? ""), m = p.messages ?? {};
  if (!rule || Number(rule[2]) !== p.itemsPerLevel) die(`placement policy: the pass rule "${p.passRule}" does not match itemsPerLevel ${p.itemsPerLevel}`);
  const top = `level${p.levels?.length}OrAbove`, keys = [...(p.levels ?? []).map((_, i) => `level${i + 1}`), top]; // the last one only after every level was passed
  for (const k of [...keys, "offerLevel1Review"]) if (!m[k]) die(`placement policy: message "${k}" is missing`);
  const promise = Object.entries(m).filter(([, e]) => /\b20\d\d\b|\bnotif|\be-?mail|let you know|tell you when|\b(january|february|march|april|june|july|august|september|october|november|december|week|month|tomorrow)\b/i.test(`${e.en} ${e["ur-Latn"]}`)).map(([k]) => k);
  if (promise.length) die(`placement policy: ${promise.join(", ")} promises a date or a notification`);
  return { levels: p.levels, perLevel: p.itemsPerLevel, passRight: Number(rule![1]), results: keys.map((k) => m[k]), offerReview: m.offerLevel1Review };
}

const voices = TEACH_VOICES, jobs = new Map<string, { id: string; lines: { voice: string; zh: string; rate?: string; pitch?: string; reading?: string; from?: string }[] }>();
const clip = (t: Target | undefined, role?: string) => {
  if (!t?.text) return;
  const one = /^\p{Script=Han}$|^〇$/u.test(t.text), er = !role && hasErhua(t), voice = role ?? WORD_VOICE[t.text] ?? (er ? ERHUA_VOICE : "F1"), rate = WORD_RATE[t.text] ?? (role ? "" : one ? ONE_SYLLABLE_RATE : er && t.text.length <= 3 ? ERHUA_WORD_RATE : ""), from = one ? WORD_FROM[t.text] : undefined; if (!voices[voice]) return; const pitch = VOICE_PITCH[voice];
  const id = createHash("sha256").update(`${voice}|${t.text}${rate && `|${rate}`}${from ? `|${from}` : ""}${pitch ? `|pitch${pitch}` : ""}`).digest("hex").slice(0, 16); t.audio = id;
  jobs.set(id, { id, lines: [{ voice: voices[voice], zh: t.text, ...(pitch ? { pitch } : {}), ...(rate ? { rate } : {}), ...(one ? { reading: t.reading, ...(from ? { from } : {}) } : {}) }] });
};
for (const l of lessons) { l.words?.forEach((t) => clip(t)); l.grammar?.forEach((g) => g.examples?.forEach((t) => clip(t))); l.dialogues?.forEach((d) => d.lines?.forEach((t) => clip(t, t.voice))); l.exercises?.forEach((e) => e.hear?.forEach((t) => clip(t, t.voice))); l.speaking?.forEach((t) => clip(t)); clip(l.talk?.opening, talkVoice(l.talk?.role ?? "")); }

// A review question names its units in its text. They become the lessons a learner is sent back to; the grammar it tests must be from them.
const unitOf = new Map(lessons.flatMap((l) => (l.grammar ?? []).map((g) => [g.id, l] as const))), wrongUnits: string[] = [];
for (const l of lessons) if (l.kind === "review") for (const e of l.exercises ?? []) {
  const named = namedUnits(e.prompt?.en ?? ""), units = named.map((n) => lessons.find((x) => x.level === l.level && x.order === n && x.kind !== "review")), other = (e.tests ?? []).filter((id) => unitOf.has(id) && !units.includes(unitOf.get(id)));
  if (!named.length || units.some((u) => !u) || other.length) wrongUnits.push(`${e.id}: names ${named.length ? `unit ${named.join(", ")}` : "no unit"}${other.length ? `, but ${other.join(", ")} is taught in another one` : ""}`);
  else e.back = units.map((u) => u!.id);
}
if (wrongUnits.length) die(`review questions must name the units that taught them: ${wrongUnits.join("; ")}`);

const bundle: TeachBundle = { packVersion: man.packVersion, importedAt: new Date().toLocaleDateString("sv") /* the calendar day here */, examLevels: man.examLevels ?? {}, placementPolicy: policy, placement, lessons, declared: declaredWords(declared), audio: {} };
const bad = [...validateTeach(bundle, TEACH, { needAudio: false }), ...checkDeclared(declared), ...checkWords(bundle, bundle.declared!)];
if (bad.length) { console.error(bad.slice(0, 80).join("\n")); die(`${bad.length} problem(s); nothing was written`); }

const A = join(OUT, "scripts/teach/audio"), renders = opt<Record<string, { file: string; seconds: number }>>(join(A, "renders.json")) ?? {};
const ear = opt<{ packVersion: string; clips: Record<string, { pass: boolean; lines: { zh: string; pass: boolean }[] }> }>(join(A, "ear-check.json"));
for (const { id, lines } of jobs.values()) {
  const r = renders[id], c = ear?.clips[id];
  if (r && c?.pass && c.lines.length === 1 && c.lines[0].pass && c.lines[0].zh === lines[0].zh && existsSync(join(OUT, "public/teach/audio", r.file))) bundle.audio[id] = { file: r.file, text: lines[0].zh, seconds: r.seconds, earCheck: "PASS" };
}
const ready = Object.keys(bundle.audio).length;
console.log(`pack ${man.packVersion}: ${lessons.length} lessons, ${placement.length} placement questions, clips ready ${ready} of ${jobs.size}`);
if (DRY) { console.log("dry run: nothing written"); process.exit(0); }
mkdirSync(A, { recursive: true });
writeFileSync(join(A, "jobs.json"), JSON.stringify({ packVersion: man.packVersion, jobs: [...jobs.values()] }, null, 1) + "\n");
if (ready < jobs.size) { console.log(`jobs written: ${A}/jobs.json. The served bundle is NOT changed until every clip is rendered and ear-checked (steps 2 to 4).`); process.exit(0); }
const out = join(OUT, "src/data/teach/bundle.json");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(bundle, null, 1) + "\n");
const back = j<TeachBundle>(out);
if (back.lessons.length !== lessons.length || validateTeach(back, TEACH, { needAudio: true }).length) die("read-back of the bundle does not match what was written");
console.log(`written and read back: ${out}`);
