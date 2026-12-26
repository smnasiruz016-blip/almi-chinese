// TAUGHT WORDS INSIDE ARABIC. Arabic runs from right to left. A Chinese or English sentence inside it must be ONE left-to-right piece: when it is
// cut into two pieces, the reader sees the second half first (U8 ex13, 26 Dec 2026: "请问，怎么去大学" was drawn "怎么去大学，请问").
// Draws every Arabic explanation of the served bundle with the real <Say>, and reads the pieces back. RED when
//   1 a piece has no dir="ltr"; 2 a mark or a number of the taught text stands outside its piece, next to it; 3 the text is not the same signs.
// The English and Roman Urdu texts must keep their signs too. Run: npx tsx scripts/gates/rtl-runs.mts [--red] [--html=<file>]
import { readFileSync, writeFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TARGET_STYLE } from "../../src/lib/teach/product";
import type { Explain, UiLang } from "../../src/teach/engine/types";
import { Said, Say } from "../../src/teach/ui/parts";

type Row = { where: string; e: Explain };
const rows: Row[] = [];
const walk = (o: unknown, where: string) => {
  if (Array.isArray(o)) o.forEach((x, i) => walk(x, `${where}/${(x as { id?: string })?.id ?? i}`));
  else if (o && typeof o === "object") { if (typeof (o as Explain).ar === "string" && typeof (o as Explain).en === "string") rows.push({ where, e: o as Explain }); else for (const [k, v] of Object.entries(o)) walk(v, `${where}/${k}`); }
};
walk(JSON.parse(readFileSync("src/data/teach/bundle.json", "utf8")), "");

const draw = (e: Explain, ui: UiLang) => renderToStaticMarkup(createElement(Say, { e, ui, tc: TARGET_STYLE }));
const plain = (h: string) => h.replace(/<[^>]*>/g, "").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const MARKS = "，。？！、；：…·";
/** pieces glued together by nothing but marks, or a number stuck to the front of a piece: the order on the screen is then not the order of the text */
const RULES: [string, RegExp][] = [
  ["a mark of the taught language stands outside its piece", new RegExp(`</bdi>[${MARKS}]|[${MARKS}]<bdi`, "u")],
  ["two pieces touch", /<\/bdi><bdi/],
  ["a number is cut from its word", /[0-9°]<bdi/],
  ["a day is cut from its month", /[0-9]{1,2} <bdi[^>]*>(?:January|February|March|April|May|June|July|August|September|October|November|December)\b/],
  ["a piece is not marked left-to-right", /<bdi(?![^>]* dir="ltr")/],
];
const check = (html: string, text: string) => [...RULES.filter(([, r]) => r.test(html)).map(([n]) => n), ...(plain(html) === text ? [] : ["the text changed"])];

const red = process.argv.includes("--red"), file = process.argv.find((a) => a.startsWith("--html="))?.slice(7);
if (red) {
  const B = '<bdi dir="ltr">', PLANTS: [string, string, string][] = [
    ["cut at the comma, as it was", `${B}请问</bdi>，${B}怎么去大学</bdi>`, "请问，怎么去大学"], ["the question mark outside", `${B}你好</bdi>？`, "你好？"], ["1st cut", `(1${B}st</bdi>)`, "(1st)"],
    ["5 March cut", `5 ${B}March 2026</bdi>`, "5 March 2026"], ["no direction", "<bdi>你好</bdi>", "你好"], ["a sign lost", `${B}你</bdi>`, "你好"],
  ];
  const blind = PLANTS.filter(([, h, t]) => !check(h, t).length), good = check(`في ${B}请问，怎么去大学？</bdi> و ${B}1st</bdi>`, "في 请问，怎么去大学？ و 1st");
  blind.forEach(([n]) => console.log(`BLIND ${n}`)); if (good.length) console.log(`BLIND control: ${good.join(", ")}`);
  console.log(blind.length || good.length ? "RTL RUNS --red: FAIL" : `RTL RUNS --red: all ${PLANTS.length} planted faults caught, the right form accepted`);
  process.exit(blind.length || good.length ? 1 : 0);
}
let bad = 0;
if (!rows.length) { bad++; console.log("FAIL the bundle holds no explanation"); }
for (const { where, e } of rows) {
  for (const f of check(draw(e, "ar"), e.ar)) { bad++; if (bad <= 25) console.log(`FAIL ${where}: ${f}: ${e.ar.slice(0, 110)}`); }
  for (const ui of ["en", "ur-Latn"] as const) if (plain(draw(e, ui)) !== e[ui]) { bad++; console.log(`FAIL ${where}: the ${ui} text changed`); }
}
const cut = rows.filter((r) => /\p{Script=Han}[，。？！、；：]+\s*\p{Script=Han}/u.test(r.e.ar)).length;
if (file) writeFileSync(file, rows.map((r) => renderToStaticMarkup(createElement(Said, { ui: "ar", className: "row", children: createElement("p", { "data-where": r.where }, createElement(Say, { e: r.e, ui: "ar", tc: TARGET_STYLE })) }))).join("\n"));
console.log(bad ? `RTL RUNS: RED, ${bad} fault(s) in ${rows.length} texts` : `RTL RUNS: GREEN, ${rows.length} Arabic texts (${cut} hold a taught-language mark between two parts)`);
process.exit(bad ? 1 : 0);
