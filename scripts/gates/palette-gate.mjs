// The AlmiWorld "Sunrise" palette, copied from the live product almi-swiss (src/app/globals.css, read 23 Dec 2026). RED when
// 1. a colour token is missing, changed or added;
// 2. a component uses a colour that is not in the palette (a raw hex or rgb value, or one of Tailwind's own colours);
// 3. a dark TEXT shade (…-text) is used as a background: buttons and tabs are coral with ink text, as in the live products.
// `--red` plants one fault of each kind and must catch every one.
import { readFileSync, readdirSync } from "node:fs";

const SUNRISE = {
  "coral": "#ff7a6b", "coral-deep": "#ff6b5b", "coral-text": "#b83a2e", "teal": "#0d9488", "teal-light": "#5eead4", "teal-text": "#0f766e",
  "accent": "#f4a340", "accent-deep": "#e08e2a", "accent-text": "#975a16", "ink": "#1a1a2e", "text": "#334155", "text-muted": "#475569",
  "gold": "#c9a961", "gold-deep": "#a88d44", "bg": "#fffbf5", "bg-peach": "#ffe8d6", "paper": "#ffffff", "on-dark": "#f8fafc",
};
const PALETTE = new Set([...Object.values(SUNRISE), "#fff", "#000", "#000000"]);
// The family bar and footer (one copy in every product) and the brand constants carry a few family colours of their own.
const FAMILY = /^(components\/almiworld\/|lib\/brand\.ts$)/;
const TAILWIND = /\b(?:bg|text|border|ring|from|to|via|fill|stroke|accent|divide|outline|decoration|shadow|caret)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/g;

const ROOT = new URL("../../src/", import.meta.url), CSS = "app/globals.css";
const read = () => Object.fromEntries(readdirSync(ROOT, { recursive: true }).map((f) => f.replaceAll("\\", "/")).filter((f) => /\.(tsx?|css|svg)$/.test(f)).map((f) => [f, readFileSync(new URL(f, ROOT), "utf8")]));

const check = (files) => {
  const bad = [], css = files[CSS] ?? "", seen = Object.fromEntries([...css.matchAll(/--color-([a-z-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim().toLowerCase()]));
  for (const [n, v] of Object.entries(SUNRISE)) if (seen[`almi-${n}`] !== v) bad.push(`--color-almi-${n} is ${seen[`almi-${n}`] ?? "missing"}, the live products have ${v}`);
  for (const n of Object.keys(seen)) if (!(n.replace(/^almi-/, "") in SUNRISE) || !n.startsWith("almi-")) bad.push(`--color-${n} is not a Sunrise token`);
  for (const [f, src] of Object.entries(files)) {
    if (FAMILY.test(f)) continue;
    for (const [h] of src.matchAll(/(?<![\w&/])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g)) if (/[a-f]/i.test(h) || h.length > 4) if (!PALETTE.has(h.toLowerCase())) bad.push(`${f}: ${h} is not a Sunrise colour`);
    for (const [h] of src.matchAll(/\b(?:rgba?|hsla?|oklch)\([^)]*\)/g)) bad.push(`${f}: ${h} is not a Sunrise token`);
    for (const [c] of src.matchAll(TAILWIND)) bad.push(`${f}: ${c} is a Tailwind colour, not a Sunrise one`);
    for (const [c] of src.matchAll(/\bbg-almi-[a-z]+-text\b/g)) bad.push(`${f}: ${c} uses a text shade as a background`);
  }
  return bad;
};

const files = read(), bad = check(files);
if (process.argv.includes("--red")) {
  if (bad.length) { console.error("the clean tree is RED; a planted fault proves nothing\n" + bad.join("\n")); process.exit(1); }
  const css = files[CSS], P = "app/page.tsx", add = (s) => ({ ...files, [P]: `${files[P]}\n// ${s}` });
  const plants = [
    ["a changed token", { ...files, [CSS]: css.replace("#FF7A6B", "#FF0000") }],
    ["a missing token", { ...files, [CSS]: css.replace(/--color-almi-ink:[^;]+;/, "") }],
    ["a new token", { ...files, [CSS]: css.replace("@theme {", "@theme {\n  --color-almi-red: #DE2910;") }],
    ["a raw hex colour", add("bg-[#DE2910]")],
    ["an rgb colour", add("rgb(222, 41, 16)")],
    ["a Tailwind colour", add("bg-red-600")],
    ["a text shade as a button", add("bg-almi-coral-text text-white")],
  ];
  const missed = plants.filter(([, w]) => !check(w).length).map(([n]) => n);
  if (missed.length) { console.error(`palette --red: missed ${missed.join(", ")}`); process.exit(1); }
  console.log(`palette --red: all ${plants.length} planted faults caught`);
} else if (bad.length) { console.error(`palette-gate RED (${bad.length}):\n  - ${bad.join("\n  - ")}`); process.exit(1); }
else console.log(`palette-gate GREEN: ${Object.keys(SUNRISE).length} Sunrise tokens as in the live products; no other colour in ${Object.keys(files).length} files`);
