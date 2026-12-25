// ONE ENGINE, MANY APPS. src/teach is copied unchanged into every AlmiWorld language app. This gate fails when one sign of the folder
// differs from the fingerprint in src/teach/fingerprint.json, so nobody can repair one copy and forget the others.
// The engine is changed only in almi-chinese: change it there, run `node scripts/gates/engine-fingerprint.mjs --write`, merge, and copy the
// WHOLE folder (with fingerprint.json) into the other apps. Line ends do not count (Windows checkouts change them).
// Run: node scripts/gates/engine-fingerprint.mjs [--red | --write]
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const DIR = join(process.cwd(), "src/teach"), FILE = join(DIR, "fingerprint.json");
const walk = (d) => readdirSync(d).flatMap((n) => { const f = join(d, n); return statSync(f).isDirectory() ? walk(f) : [f]; });
const read = () => Object.fromEntries(walk(DIR).filter((f) => f !== FILE).map((f) => [relative(DIR, f).replace(/\\/g, "/"), readFileSync(f, "utf8").replace(/\r\n/g, "\n")]));
const print = (files) => Object.fromEntries(Object.keys(files).sort().map((f) => [f, createHash("sha256").update(files[f]).digest("hex")]));
const whole = (p) => createHash("sha256").update(JSON.stringify(p)).digest("hex").slice(0, 16);

if (process.argv.includes("--write")) { const files = print(read()); writeFileSync(FILE, JSON.stringify({ engine: whole(files), files }, null, 1) + "\n"); console.log(`written: engine ${whole(files)}, ${Object.keys(files).length} files`); process.exit(0); }

const want = JSON.parse(readFileSync(FILE, "utf8"));
function check(files) {
  const now = print(files), bad = [];
  for (const f of new Set([...Object.keys(now), ...Object.keys(want.files)])) if (now[f] !== want.files[f]) bad.push(`src/teach/${f}: ${!now[f] ? "missing" : !want.files[f] ? "not part of the engine" : "changed"}`);
  if (!bad.length && whole(now) !== want.engine) bad.push("fingerprint.json was edited by hand");
  return bad;
}
const bad = check(read());
bad.forEach((b) => console.log(`FAIL ${b}`));
if (bad.length || !process.argv.includes("--red")) { console.log(bad.length ? `ENGINE FINGERPRINT FAIL (${bad.length}): this copy is not the shared engine` : `ENGINE FINGERPRINT PASS: engine ${want.engine}, ${Object.keys(want.files).length} files`); process.exit(bad.length ? 1 : 0); }

const PLANTS = [
  ["one sign is changed", (f) => { f["engine/mark.ts"] += " "; }],
  ["a file is missing", (f) => { delete f["ui/Talk.tsx"]; }],
  ["a file is added", (f) => { f["engine/extra.ts"] = "export {};"; }],
];
const blind = PLANTS.filter(([, plant]) => { const f = read(); plant(f); return !check(f).length; });
blind.forEach(([n]) => console.log(`BLIND ${n}`));
console.log(blind.length ? `ENGINE FINGERPRINT --red: FAIL, ${blind.length} not caught` : `ENGINE FINGERPRINT --red: all ${PLANTS.length} planted faults caught`);
process.exit(blind.length ? 1 : 0);
