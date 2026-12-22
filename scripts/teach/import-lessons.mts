// LESSON IMPORTER. Reads the teacher part of the verified pack and writes the ONE served lesson bundle, src/data/teach/bundle.json.
//   npx tsx scripts/teach/import-lessons.mts [--pack=<dir>] [--dry-run]      default: C:/Projects/_handoffs/factory/AlmiChinese/pack2026/teach
// The whole pack is refused on any error (src/teach/engine/validate.ts). Format: pack2026/README.md, part "teach".
// The author writes no clip ids: this file gives every spoken text its clip. Steps:
//   1. run this → scripts/teach/audio/jobs.json (nothing is served yet: lessons need their clips)
//   2. python scripts/audio/render-edge.py --jobs scripts/teach/audio/jobs.json --out-dir public/teach/audio --report scripts/teach/audio/renders.json
//   3. python scripts/audio/ear-check.py --jobs scripts/teach/audio/jobs.json --renders scripts/teach/audio/renders.json --out-dir public/teach/audio --report scripts/teach/audio/ear-check.json
//   4. run this again → the bundle is written, only when EVERY clip passed
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { TEACH } from "../../src/lib/teach/product";
import { VOICES } from "../../src/lib/hsk/types";
import { validateTeach } from "../../src/teach/engine/validate";
import type { Lesson, PlacementItem, Target, TeachBundle } from "../../src/teach/engine/types";

const PACK = process.argv.find((a) => a.startsWith("--pack="))?.slice(7) ?? "C:/Projects/_handoffs/factory/AlmiChinese/pack2026/teach", DRY = process.argv.includes("--dry-run");
const die = (m: string): never => { console.error(`IMPORT REFUSED: ${m}`); process.exit(1); };
const j = <T,>(p: string): T => { try { return JSON.parse(readFileSync(p, "utf8")) as T; } catch (e) { return die(`${p}: ${(e as Error).message}`); } };
const opt = <T,>(p: string): T | null => (existsSync(p) ? j<T>(p) : null);

if (!existsSync(join(PACK, "manifest.json"))) die(`no manifest.json in ${PACK} (the lessons have not arrived; the bundle stays empty and the site says lessons are coming)`);
const man = j<{ packVersion: string; lessons: string[]; placement: string; examLevels?: TeachBundle["examLevels"] }>(join(PACK, "manifest.json"));
if (!/^\d{4}-\d{2}-\d{2}[.-]\w+$/.test(man.packVersion ?? "")) die('manifest.packVersion must look like "2026-12-28.1"');
const lessons = man.lessons.flatMap((f) => j<Lesson[]>(join(PACK, f))), placement = j<PlacementItem[]>(join(PACK, man.placement));

const voices: Record<string, string> = VOICES, jobs = new Map<string, { id: string; lines: { voice: string; zh: string }[] }>();
const clip = (t: Target | undefined, voice = "F1") => { if (!t?.text || !voices[voice]) return; const id = createHash("sha256").update(`${voice}|${t.text}`).digest("hex").slice(0, 16); t.audio = id; jobs.set(id, { id, lines: [{ voice: voices[voice], zh: t.text }] }); };
for (const l of lessons) { l.words?.forEach((t) => clip(t)); l.grammar?.forEach((g) => g.examples?.forEach((t) => clip(t))); l.dialogues?.forEach((d) => d.lines?.forEach((t) => clip(t, t.voice))); l.exercises?.forEach((e) => e.hear?.forEach((t) => clip(t, t.voice))); l.speaking?.forEach((t) => clip(t)); clip(l.talk?.opening); }

const bundle: TeachBundle = { packVersion: man.packVersion, importedAt: new Date().toISOString().slice(0, 10), examLevels: man.examLevels ?? {}, placement, lessons, audio: {} };
const bad = validateTeach(bundle, TEACH, { needAudio: false });
if (bad.length) { console.error(bad.slice(0, 80).join("\n")); die(`${bad.length} problem(s); nothing was written`); }

const A = "scripts/teach/audio", renders = opt<Record<string, { file: string; seconds: number }>>(join(A, "renders.json")) ?? {};
const ear = opt<{ packVersion: string; clips: Record<string, { pass: boolean; lines: { zh: string; pass: boolean }[] }> }>(join(A, "ear-check.json"));
for (const { id, lines } of jobs.values()) {
  const r = renders[id], c = ear?.clips[id];
  if (r && c?.pass && c.lines.length === 1 && c.lines[0].pass && c.lines[0].zh === lines[0].zh && existsSync(join("public/teach/audio", r.file))) bundle.audio[id] = { file: r.file, text: lines[0].zh, seconds: r.seconds, earCheck: "PASS" };
}
const ready = Object.keys(bundle.audio).length;
console.log(`pack ${man.packVersion}: ${lessons.length} lessons, ${placement.length} placement questions, clips ready ${ready} of ${jobs.size}`);
if (DRY) { console.log("dry run: nothing written"); process.exit(0); }
mkdirSync(A, { recursive: true });
writeFileSync(join(A, "jobs.json"), JSON.stringify({ packVersion: man.packVersion, jobs: [...jobs.values()] }, null, 1) + "\n");
if (ready < jobs.size) { console.log(`jobs written: ${A}/jobs.json. The served bundle is NOT changed until every clip is rendered and ear-checked (steps 2 to 4).`); process.exit(0); }
const out = "src/data/teach/bundle.json";
writeFileSync(out, JSON.stringify(bundle, null, 1) + "\n");
const back = j<TeachBundle>(out);
if (back.lessons.length !== lessons.length || validateTeach(back, TEACH, { needAudio: true }).length) die("read-back of the bundle does not match what was written");
console.log(`written and read back: ${out}`);
