// RR-454 · RED/GREEN proof for rr454-header.mjs: each fault goes into one file, the gate must go RED, then the exact bytes come back and
// the gate must go GREEN. Run: node scripts/gates/rr454-header-sabotage.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const red = () => spawnSync("node", ["scripts/gates/rr454-header.mjs"], { encoding: "utf8", windowsHide: true }).status !== 0;
const FAULTS = [
  ["the desktop header hard-codes Log in again", "src/components/GlobalHeader.tsx", (s) => s.replace("<HeaderAuthNav />", '<a href="/login">Log in</a>')],
  ["signed-in links list Log in", "src/components/header-nav.ts", (s) => s.replace('{ label: "Account", href: "/account" },', '{ label: "Log in", href: "/login" },')],
  ["the mobile menu shows the sign-up button to everyone", "src/components/HeaderMobileMenu.tsx", (s) => s.replace("{signedIn ? null : (", "{false ? null : (")],
  ["the mobile menu ignores sign-in state", "src/components/HeaderMobileMenu.tsx", (s) => s.replace("navFor(signedIn)", "navFor(false)")],
  ["/api/me always says signed out", "src/app/api/me/route.ts", (s) => s.replace("loggedIn: Boolean(user)", "loggedIn: false")],
];
let bad = 0;
for (const [name, file, inject] of FAULTS) {
  const orig = readFileSync(file);
  const changed = inject(orig.toString("utf8"));
  if (changed === orig.toString("utf8")) { console.log(`  NOT INJECTED  ${name}`); bad++; continue; }
  writeFileSync(file, changed);
  let r1;
  try { r1 = red(); } finally { writeFileSync(file, orig); }
  const r2 = red();
  const okay = r1 && !r2 && readFileSync(file).equals(orig);
  if (!okay) bad++;
  console.log(`  ${okay ? "PASS" : "FAIL"}  ${name}: RED ${r1 ? "yes" : "NO"} → restored → GREEN ${!r2 ? "yes" : "NO"}`);
}
console.log(bad ? `\nSABOTAGE FAIL (${bad})` : `\nSABOTAGE PASS (${FAULTS.length} faults, each RED then GREEN)`);
process.exit(bad ? 1 : 0);
