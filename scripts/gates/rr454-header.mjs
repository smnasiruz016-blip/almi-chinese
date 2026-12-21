// RR-454 · AlmiChinese header: Account (not "Log in", not the sign-up button) once the visitor is signed in. Same pattern as RR-452 / RR-444.
// Pure node, run in the Vercel build. Run: node scripts/gates/rr454-header.mjs
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const fails = [];
const ok = (c, n) => { if (!c) fails.push(n); console.log(`  [${c ? "PASS" : "FAIL"}] ${n}`); };
const read = (p) => (existsSync(join(ROOT, p)) ? readFileSync(join(ROOT, p), "utf8") : "");
const strip = (t) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

const gh = strip(read("src/components/GlobalHeader.tsx")), mm = strip(read("src/components/HeaderMobileMenu.tsx"));
const nav = read("src/components/header-nav.ts"), auth = strip(read("src/components/HeaderAuthNav.tsx"));
const me = strip(read("src/app/api/me/route.ts")), hook = strip(read("src/components/useSignedIn.ts"));
ok(!/Log in|Start practising free|PRODUCT_NAV/.test(gh + mm), "GlobalHeader and the mobile menu hard-code no Log in / sign-up button");
ok(/<HeaderAuthNav \/>/.test(gh), "the desktop header renders the sign-in-aware links");
ok(/SIGNED_IN_NAV = \[[^\]]*label: "Account"/.test(nav) && !/SIGNED_IN_NAV = \[[^\]]*Log in/.test(nav), "signed in, the header lists Account and not Log in");
ok(/useSignedIn\(\)/.test(auth) && /useSignedIn\(\)/.test(mm) && /signedIn \? null/.test(auth) && /signedIn \? null/.test(mm), "desktop and mobile hide the sign-up button when signed in");
ok(/navFor\(signedIn\)/.test(auth) && /navFor\(signedIn\)/.test(mm), "desktop and mobile list the links for the sign-in state");
ok(/fetch\("\/api\/me"/.test(hook), "the header asks /api/me who is signed in");
ok(/getCurrentUser\(\)/.test(me) && /loggedIn: Boolean\(user\)/.test(me) && /no-store/.test(me), "/api/me answers whether someone is signed in, never cached");

console.log(fails.length ? `\nRR-454 HEADER GATE FAIL (${fails.length})` : "\nRR-454 HEADER GATE PASS");
process.exit(fails.length ? 1 : 0);
