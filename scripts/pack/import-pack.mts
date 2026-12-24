// PACK IMPORTER. Reads the verified content pack and writes the ONE served bundle, src/data/hsk/bundle.json.
//
//   npx tsx scripts/pack/import-pack.mts [--pack=<dir>] [--dry-run]
//   default <dir>: C:/Projects/_handoffs/factory/AlmiChinese/pack2026   (the owner's PC; the pack is never committed raw)
//
// It REFUSES the whole pack on any invalid item (src/lib/hsk/validate.ts) — a half-imported pack is how a bank ends up with
// items nobody checked. Pack format: pack2026/README.md. Steps after a first import:
//   1. python scripts/audio/render-edge.py        renders every sentence with the free Edge zh-CN voices → public/hsk/audio/
//   2. python scripts/audio/ear-check.py          faster-whisper (offline, Chinese) checks EVERY sentence → scripts/audio/ear-check.json
//   3. npx tsx scripts/pack/blind-export.mts      the key-free sheet for an independent blind re-solve → scripts/pack/blind-resolve.json
//   4. run this importer again: it adds each clip to the bundle only if it is rendered AND every sentence passed the ear check.
//   5. npx tsx scripts/gates/hsk-content-gate.mts must be GREEN.
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import { validateItem } from "../../src/lib/hsk/validate";
import { VOICES, type Bundle, type HskItem, type WordEntry, type CharEntry } from "../../src/lib/hsk/types";
import type { HskLevel } from "../../src/lib/hsk/levels";

const ROOT = process.cwd();
const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const PACK = arg("pack") ?? "C:/Projects/_handoffs/factory/AlmiChinese/pack2026";
const DRY = process.argv.includes("--dry-run");

interface Manifest {
  packVersion: string;
  items: string[];
  words?: Partial<Record<HskLevel, string>>;
  characters?: Partial<Record<HskLevel, string>>;
}

const die = (m: string) => { console.error(`IMPORT REFUSED: ${m}`); process.exit(1); };
const j = <T,>(p: string): T => { try { return JSON.parse(readFileSync(p, "utf8")) as T; } catch (e) { return die(`${p}: ${(e as Error).message}`) as never; } };

if (!existsSync(join(PACK, "manifest.json"))) die(`no manifest.json in ${PACK} (the pack has not arrived; the bundle stays empty and every page says practice is coming)`);
const man = j<Manifest>(join(PACK, "manifest.json"));
if (!/^\d{4}-\d{2}-\d{2}[.-]\w+$/.test(man.packVersion ?? "")) die('manifest.packVersion must look like "2026-12-28.1"');

const items: HskItem[] = man.items.flatMap((f) => j<HskItem[]>(join(PACK, f)));
const errs: string[] = [];
const ids = new Set<string>();
for (const it of items) {
  if (ids.has(it.id)) errs.push(`${it.id}: duplicate id`);
  ids.add(it.id);
  errs.push(...validateItem(it));
  if (it.image && !existsSync(join(PACK, "images", it.image.file))) errs.push(`${it.id}: images/${it.image.file} not in the pack`);
}
const words: Bundle["words"] = {};
for (const [lv, f] of Object.entries(man.words ?? {})) {
  const list = j<WordEntry[]>(join(PACK, f!));
  list.forEach((w, k) => { if (!w.hanzi || !w.pinyin || !w.en || /[1-5]\b/.test(w.pinyin)) errs.push(`${f}[${k}]: word needs hanzi, tone-marked pinyin and en`); });
  words[lv as HskLevel] = list;
}
const characters: Bundle["characters"] = {};
const STROKES = join(ROOT, "node_modules/hanzi-writer-data");
for (const [lv, f] of Object.entries(man.characters ?? {})) {
  const list = j<CharEntry[]>(join(PACK, f!));
  list.forEach((c, k) => {
    if ([...(c.char ?? "")].length !== 1) errs.push(`${f}[${k}]: one character per entry`);
    else if (!existsSync(join(STROKES, `${c.char}.json`))) errs.push(`${f}[${k}]: no stroke data for ${c.char}`);
  });
  characters[lv as HskLevel] = list;
}
if (errs.length) { console.error(errs.slice(0, 80).join("\n")); die(`${errs.length} problem(s); nothing was written`); }

// audio: only clips that are rendered AND whose every sentence passed the ear check for THIS script text
type Renders = Record<string, { file: string; voices: string[]; seconds: number }>;
type Ear = { packVersion: string; clips: Record<string, { pass: boolean; lines: { zh: string; pass: boolean }[] }> };
const renders: Renders = existsSync(join(ROOT, "scripts/audio/renders.json")) ? j<Renders>(join(ROOT, "scripts/audio/renders.json")) : {};
const ear: Ear | null = existsSync(join(ROOT, "scripts/audio/ear-check.json")) ? j<Ear>(join(ROOT, "scripts/audio/ear-check.json")) : null;
const audio: Bundle["audio"] = {};
const jobs: { id: string; lines: { voice: string; zh: string }[] }[] = [];
for (const it of items) if (it.audio) {
  jobs.push({ id: it.audio.id, lines: it.audio.lines.map((l) => ({ voice: VOICES[l.voice], zh: l.zh })) });
  const r = renders[it.audio.id], c = ear?.packVersion === man.packVersion ? ear.clips[it.audio.id] : undefined;
  const same = c && c.lines.length === it.audio.lines.length && c.lines.every((x, k) => x.zh === it.audio!.lines[k].zh && x.pass);
  if (r && c?.pass && same && existsSync(join(ROOT, "public/hsk/audio", r.file))) audio[it.audio.id] = { ...r, earCheck: "PASS" };
}

const bundle: Bundle = { packVersion: man.packVersion, importedAt: new Date().toISOString().slice(0, 10), items, words, characters, audio };
const nAudio = jobs.length, nReady = Object.keys(audio).length;
console.log(`pack ${man.packVersion}: ${items.length} items, ${Object.values(words).flat().length} words, ${Object.values(characters).flat().length} characters, audio ${nReady}/${nAudio} rendered + ear-checked`);
if (DRY) { console.log("dry run: nothing written"); process.exit(0); }

mkdirSync(join(ROOT, "public/hsk/img"), { recursive: true });
for (const it of items) if (it.image) copyFileSync(join(PACK, "images", it.image.file), join(ROOT, "public/hsk/img", it.image.file));
const chars = new Set(Object.values(characters).flat().map((c) => c!.char));
if (chars.size) {
  mkdirSync(join(ROOT, "public/hsk/strokes"), { recursive: true });
  for (const ch of chars) copyFileSync(join(STROKES, `${ch}.json`), join(ROOT, "public/hsk/strokes", `${ch}.json`));
  copyFileSync(join(STROKES, "ARPHICPL.TXT"), join(ROOT, "public/hsk/strokes/ARPHICPL.TXT"));
}
writeFileSync(join(ROOT, "scripts/audio/jobs.json"), JSON.stringify({ packVersion: man.packVersion, jobs }, null, 1) + "\n");
writeFileSync(join(ROOT, "src/data/hsk/bundle.json"), JSON.stringify(bundle, null, 1) + "\n");
// read back (a tool reporting success is not evidence it succeeded)
const back = j<Bundle>(join(ROOT, "src/data/hsk/bundle.json"));
if (back.items.length !== items.length || back.packVersion !== man.packVersion) die("read-back of bundle.json does not match what was written");
console.log(`written: src/data/hsk/bundle.json (read back: ${back.items.length} items), scripts/audio/jobs.json (${nAudio} clips)`);
if (nReady < nAudio) console.log(`next: render and ear-check ${nAudio - nReady} clip(s), then import again`);
