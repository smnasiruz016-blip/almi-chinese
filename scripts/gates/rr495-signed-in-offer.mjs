// RR-495 · a signed-in learner is never offered "try free for 48 hours" or sent to sign up (their 48 hours began at sign-up).
// The home page is static, so every such line there must sit in a signed-out branch (<BySignIn signedOut=…>); /pricing reads the
// session, so its offer must depend on `user`. RR-495b (AlmiDutch #40): a sentence followed on the next line by <BySignIn …/>
// loses its space in the render ("material.Try free" was live), so that is a failure too.
// Pure node, no install. RED when an offer line is added outside a signed-out branch.  node scripts/gates/rr495-signed-in-offer.mjs [--red]
import { readFileSync } from "node:fs";

const OFFER = /try free|free for 48 hours|href="\/signup"|Create (a )?free account/i;
const STATIC = ["src/app/page.tsx"];
const fails = [];
const ok = (cond, name) => { if (!cond) fails.push(name); console.log(`  [${cond ? "PASS" : "FAIL"}] ${name}`); };

export function unguarded(src) {
  const lines = src.split(/\r?\n/), bad = [];
  lines.forEach((l, i) => {
    if (!OFFER.test(l) || /^\s*(\/\/|\*|\/\*|\{\/\*)/.test(l)) return;
    const before = lines.slice(Math.max(0, i - 8), i + 1).join("\n");
    const at = before.length - l.length + l.search(OFFER); // judge the branch at the offer words, not at the end of the line
    const open = before.lastIndexOf("signedOut=", at), shut = before.lastIndexOf("signedIn=", at);
    const isFaqData = /^\s*a: "Try free for 48 hours/.test(l); // the cost answer is rendered through BySignIn (checked below)
    if (!(open >= 0 && open > shut) && !isFaqData) bad.push(`${i + 1}: ${l.trim().slice(0, 100)}`);
  });
  return bad;
}

/** RR-495b: a sentence followed by <BySignIn …/> on the next line loses its space. */
const glued = (src) => { const L = src.split(/\r?\n/), out = []; for (let i = 1; i < L.length; i++) if (/^\s*<BySignIn\b/.test(L[i]) && /[A-Za-z0-9.,!?:;)]\s*$/.test(L[i - 1]) && !/[>{}]\s*$/.test(L[i - 1]) && !/^\s*(\/\/|\*)/.test(L[i - 1])) out.push(i + 1); return out; };

const run = (files) => {
  for (const f of STATIC) { const g = glued(files[f]); ok(g.length === 0, `${f}: no sentence glued to the sign-in text after it${g.length ? ` (line ${g.join(", ")})` : ""}`); }
  for (const f of STATIC) {
    const bad = unguarded(files[f]);
    ok(bad.length === 0, `${f}: every offer or sign-up line is in a signed-out branch${bad.length ? ` (${bad.join(" | ")})` : ""}`);
  }
  ok(/f\.q === COST_Q \? <BySignIn signedOut=\{f\.a\} signedIn=\{COST_SIGNED_IN\} \/>/.test(files["src/app/page.tsx"]), "home: the cost answer is shown by sign-in state");
  const pricing = files["src/app/pricing/page.tsx"];
  ok(/\{user \? "\$12\/month unlocks[^"]*" : "Try free for 48 hours, no card\. Then \$12\/month\."\}/.test(pricing), "pricing: the headline depends on the signed-in user");
  ok(/\{user \? "" : "No card for the free 48 hours\. "\}/.test(pricing), "pricing: the footnote's free-48-hours words only for a signed-out visitor");
  ok(/\{!isLoggedIn \? \(/.test(pricing), "pricing: the plan card's sign-up button only for a signed-out visitor");
  ok(/<select\s+name="level"\s+defaultValue=\{currentLevel\}\s+className="[^"]*\bmax-w-full\b[^"]*"/.test(files["src/app/(app)/account/page.tsx"]), "account: the level select cannot be wider than the screen");
};

const files = Object.fromEntries([...STATIC, "src/app/pricing/page.tsx", "src/app/(app)/account/page.tsx"].map((f) => [f, readFileSync(f, "utf8")]));
if (process.argv.includes("--red")) {
  const plant = [
    ["src/app/page.tsx", (s) => s.replace("100% original material.{\" \"}", "100% original material.")],
    ["src/app/page.tsx", (s) => s.replace(/<BySignIn\s+signedOut=\{<Link href="\/signup" className=\{HERO_BTN\}>/, "<div>{<Link href=\"/signup\" className={HERO_BTN}>")],
    ["src/app/page.tsx", (s) => s.replace('<BySignIn signedOut="Try free for 48 hours, no card. Then $12/month. Cancel anytime." signedIn={PRICE_SIGNED_IN} />', "Try free for 48 hours, no card. Then $12/month. Cancel anytime.")],
    ["src/app/page.tsx", (s) => s.replace("{f.q === COST_Q ? <BySignIn signedOut={f.a} signedIn={COST_SIGNED_IN} /> : f.a}", "{f.a}")],
    ["src/app/(app)/account/page.tsx", (s) => s.replace("min-h-[40px] w-full min-w-0 max-w-full rounded-md", "min-h-[40px] rounded-md")],
    ["src/app/pricing/page.tsx", (s) => s.replace('{user ? "" : "No card for the free 48 hours. "}', "No card for the free 48 hours. ")],
    ["src/app/pricing/page.tsx", (s) => s.replace('{user ? "$12/month unlocks', '{false ? "$12/month unlocks')],
    ["src/app/pricing/page.tsx", (s) => s.replace("{!isLoggedIn ? (", "{true ? (")],
  ];
  run(files);
  if (fails.length) { console.log("\nthe clean files are RED, so a planted fault proves nothing"); process.exit(1); }
  let blind = 0;
  for (const [f, change] of plant) {
    const copy = { ...files, [f]: change(files[f]) };
    if (copy[f] === files[f]) { console.log(`  planted fault in ${f} did not apply`); blind++; continue; }
    fails.length = 0; run(copy);
    if (!fails.length) { console.log(`  BLIND: fault in ${f} stayed GREEN`); blind++; }
  }
  console.log(blind ? `\nRR-495 signed-in offer --red: ${blind} fault(s) NOT caught` : `\nRR-495 signed-in offer --red: all ${plant.length} planted faults caught`);
  process.exit(blind ? 1 : 0);
}
run(files);
console.log(fails.length ? "\nSIGNED-IN OFFER GATE FAIL" : "\nSIGNED-IN OFFER GATE PASS");
process.exit(fails.length ? 1 : 0);
