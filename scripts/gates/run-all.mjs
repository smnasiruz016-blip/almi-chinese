// Every gate, in the Vercel build and locally, each GREEN run followed by its planted-fault (--red) proof where it has one.
// A gate whose --red run does not catch every planted fault fails the build like a RED gate: a gate that cannot refuse is not a
// gate. Pure node + tsx; no network, no database, no secrets. Run: node scripts/gates/run-all.mjs
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const tsx = join(process.cwd(), "node_modules", ".bin", process.platform === "win32" ? "tsx.cmd" : "tsx");
const GATES = [
  ["health", ["node", "scripts/seo/health-gate.mjs"]],
  ["Sunrise palette", ["node", "scripts/gates/palette-gate.mjs"]],
  ["Sunrise palette --red", ["node", "scripts/gates/palette-gate.mjs", "--red"]],
  ["health --red", ["node", "scripts/seo/health-gate.mjs", "--red"]],
  ["family nav", ["node", "scripts/gates/family-nav.mjs"]],
  ["free 48 hours offer", ["node", "scripts/gates/offer-48h.mjs"]],
  ["RR-454 header", ["node", "scripts/gates/rr454-header.mjs"]],
  ["RR-495 signed-in offer", ["node", "scripts/gates/rr495-signed-in-offer.mjs"]],
  ["RR-495 signed-in offer --red", ["node", "scripts/gates/rr495-signed-in-offer.mjs", "--red"]],
  ["fork hygiene + HSK 2.0", ["node", "scripts/gates/fork-hygiene.mjs"]],
  ["fork hygiene --red", ["node", "scripts/gates/fork-hygiene.mjs", "--red"]],
  ["HSK facts", ["node", "scripts/gates/hsk-facts-gate.mjs"]],
  ["HSK facts --red", ["node", "scripts/gates/hsk-facts-gate.mjs", "--red"]],
  ["Chinese text + 430 px", ["node", "scripts/gates/hsk-text-gate.mjs"]],
  ["Chinese text --red", ["node", "scripts/gates/hsk-text-gate.mjs", "--red"]],
  ["HSK content (bundle)", [tsx, "scripts/gates/hsk-content-gate.mts"]],
  ["HSK content --red", [tsx, "scripts/gates/hsk-content-gate.mts", "--red"]],
  ["language teacher", [tsx, "scripts/gates/teach-gate.mts"]],
  ["language teacher --red", [tsx, "scripts/gates/teach-gate.mts", "--red"]],
  ["taught words inside Arabic", [tsx, "scripts/gates/rtl-runs.mts"]],
  ["taught words inside Arabic --red", [tsx, "scripts/gates/rtl-runs.mts", "--red"]],
  ["honest offer", [tsx, "scripts/gates/honest-offer.mts"]],
  ["honest offer --red", [tsx, "scripts/gates/honest-offer.mts", "--red"]],
  ["shared engine", ["node", "scripts/gates/engine-fingerprint.mjs"]],
  ["shared engine --red", ["node", "scripts/gates/engine-fingerprint.mjs", "--red"]],
  ["languages with spaces", [tsx, "scripts/teach/word-languages.test.mts"]],
  ["languages with spaces --red", [tsx, "scripts/teach/word-languages.test.mts", "--red"]],
  ["a new lesson needs no code", [tsx, "scripts/teach/unit4.test.mts"]],
  ["ORDER questions have one answer", [tsx, "scripts/teach/order-check.mts"]],
  ["ORDER questions --red", [tsx, "scripts/teach/order-check.mts", "--red"]],
  ["webhook product", [tsx, "scripts/gates/webhook-product.test.mts"]],
  ["marking", [tsx, "scripts/tests/marking.test.mts"]],
  ["marking --red", [tsx, "scripts/tests/marking.test.mts", "--red"]],
];

let failed = 0;
for (const [name, [cmd, ...args]] of GATES) {
  const r = spawnSync(cmd, args, { encoding: "utf8", windowsHide: true, shell: process.platform === "win32" && cmd.endsWith(".cmd") });
  const out = `${r.stdout ?? ""}${r.stderr ?? ""}`.trim().split(/\r?\n/);
  const pass = r.status === 0;
  if (!pass) failed++;
  console.log(`[${pass ? "PASS" : "FAIL"}] ${name} — ${out[out.length - 1] ?? ""}`);
  if (!pass) for (const l of out.filter((x) => /FAIL|BLIND|Error|error/.test(x)).slice(0, 15)) console.log(`        ${l}`);
}
console.log(failed ? `\nGATES FAIL (${failed} of ${GATES.length})` : `\nGATES PASS (${GATES.length} of ${GATES.length})`);
process.exit(failed ? 1 : 0);
