// RR-400 health gate (runs first in `npm run build`; no network, no database).
// 1. A site icon exists, so browsers do not request a missing /favicon.ico (a 404 in the console costs Best Practices).
// 2. The coral, teal and amber-accent TEXT shades reach WCAG AA (4.5:1) on every light page background token.
// 3. globals.css really applies those shades to the .text-almi-coral / -coral-deep / -teal / -accent / -accent-deep classes.
// Sabotage: set --color-almi-coral-text back to #ff6b5b, or delete src/app/icon.svg; the gate must go RED.
// 4. Text on a solid brand colour (buttons, badges, tabs, also on hover) reaches 4.5:1 in every component. The header logo "A" is a
//    logo, which WCAG exempts. `--red` plants pale buttons and must catch each one.
import { existsSync, readFileSync, readdirSync } from "node:fs";

const ROOT = new URL("../../", import.meta.url);
const fails = [];

const ICONS = ["src/app/icon.svg", "src/app/icon.png", "src/app/favicon.ico", "public/favicon.ico"];
if (!ICONS.some((p) => existsSync(new URL(p, ROOT)))) fails.push(`no site icon (expected one of ${ICONS.join(", ")})`);

const css = readFileSync(new URL("src/app/globals.css", ROOT), "utf8");
const token = (name) => css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})\\b`))?.[1];
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const backgrounds = ["almi-bg", "almi-paper", "almi-bg-peach"].map((n) => [n, token(n)]).filter(([, v]) => v);
for (const t of ["almi-coral-text", "almi-teal-text", "almi-accent-text"]) {
  const fg = token(t);
  if (!fg) { fails.push(`--color-${t} is missing from globals.css`); continue; }
  for (const [n, bg] of backgrounds) {
    const r = ratio(fg, bg);
    if (r < 4.5) fails.push(`--color-${t} ${fg} on --color-${n} ${bg} is ${r.toFixed(2)}:1 (< 4.5:1)`);
  }
}
const MAP = [["text-almi-coral-deep", "almi-coral-text"], ["text-almi-coral", "almi-coral-text"], ["text-almi-teal", "almi-teal-text"], ["text-almi-accent-deep", "almi-accent-text"], ["text-almi-accent", "almi-accent-text"]];
for (const [cls, t] of MAP) {
  const re = new RegExp(`\\.${cls}\\s*[,{][^}]*color:\\s*var\\(--color-${t}\\)`);
  if (!re.test(css)) fails.push(`.${cls} is not mapped to var(--color-${t}) in globals.css`);
}

// one string of classes at a time: the solid background and its text, at rest and on hover
const TEXT_AS = Object.fromEntries(MAP.map(([cls, t]) => [cls.slice(5), t]));
const hex = (n) => (n === "white" ? "#ffffff" : n === "black" ? "#000000" : token(n));
const pale = (src) => src.split(/["'`]/).flatMap((s) => {
  const all = s.split(/\s+/), pick = (re) => all.map((c) => c.match(re)?.[1]).filter(Boolean).pop();
  const bg = pick(/^bg-(almi-[a-z-]+)$/), fg = pick(/^text-(white|black|almi-[a-z-]+)$/), bg2 = pick(/^hover:bg-(almi-[a-z-]+)$/) ?? bg, fg2 = pick(/^hover:text-(white|black|almi-[a-z-]+)$/);
  return [[bg, fg && (TEXT_AS[fg] ?? fg), ""], [bg2, fg2 ?? (fg && (TEXT_AS[fg] ?? fg)), " on hover"]].flatMap(([b, f, when]) => (b && f && hex(b) && hex(f) && ratio(hex(b), hex(f)) < 4.5 ? [`${f} on ${b}${when} is ${ratio(hex(b), hex(f)).toFixed(2)}:1`] : []));
});
const LOGO = '<span aria-hidden className="flex h-9 w-9 items-center justify-center rounded-lg bg-almi-coral text-lg font-bold text-white">A</span>';
if (process.argv.includes("--red")) {
  const plants = ["bg-almi-coral px-6 text-white", "bg-almi-teal text-white", "bg-almi-accent text-white", "bg-almi-gold text-white", "bg-almi-coral text-almi-ink hover:bg-almi-ink", "bg-almi-coral text-almi-coral"].filter((p) => !pale(`className="${p}"`).length);
  const good = ["bg-almi-coral text-almi-ink hover:bg-almi-coral-deep", "bg-almi-coral-text text-white hover:bg-almi-ink", "bg-almi-teal-text text-white", "bg-almi-coral/10 text-almi-ink"].filter((p) => pale(`className="${p}"`).length);
  if (plants.length || good.length) { console.error(`health --red: missed ${plants.join(" | ")}; wrongly refused ${good.join(" | ")}`); process.exit(1); }
  console.log("health --red: all 6 pale plants caught, 4 readable ones accepted"); process.exit(0);
}
let files = 0;
for (const f of readdirSync(new URL("src/", ROOT), { recursive: true })) {
  if (!/\.tsx?$/.test(f)) continue;
  files++; for (const p of pale(readFileSync(new URL("src/" + f.replaceAll("\\", "/"), ROOT), "utf8").replace(LOGO, ""))) fails.push(`src/${f}: ${p} (< 4.5:1)`);
}
if (!files) fails.push("no component was read");

if (fails.length) { console.error(`health-gate RED (${fails.length}):\n  - ${fails.join("\n  - ")}`); process.exit(1); }
console.log(`health-gate GREEN: icon present; coral/teal/accent text >= 4.5:1 on ${backgrounds.map(([n]) => n).join(", ")}; classes mapped; text on solid brand colours >= 4.5:1 in ${files} files`);
