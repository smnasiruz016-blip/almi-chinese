// CHINESE TEXT + LAYOUT gate (static; the live 430 px check is done in a real browser on the preview). RED when:
//   1. the CJK font stack loses a system Simplified-Chinese font (PingFang SC, Microsoft YaHei, Noto Sans CJK SC);
//   2. <Zh> stops setting lang="zh-CN" or the "zh" class, or the pinyin toggle / pre-paint script / hide rules go missing;
//   3. a .tsx line renders Chinese characters without lang="zh-CN" on it or within the 6 lines above (Japanese glyphs otherwise);
//   4. a text line ending a sentence is followed on the next line by an inline element (<Link>, <a>, <strong>, <BySignIn>, <Zh>):
//      JSX drops that line break, so the words glue ("site.Our", "material.Try free" were live in two forks);
//   5. 430 px: a <select> or <table> without a width guard (max-w-full / overflow-x-auto), or an <img> with neither max-w-full nor a fixed width and height.
// Run: node scripts/gates/hsk-text-gate.mjs [--red]
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const fails = [];
const ok = (c, n) => { if (!c) fails.push(n); };
const walk = (d) => readdirSync(d).flatMap((n) => { const f = join(d, n); return statSync(f).isDirectory() ? walk(f) : /\.tsx$/.test(n) ? [f] : []; });
const rel = (f) => relative(ROOT, f).replace(/\\/g, "/");
const HAN = /\p{Script=Han}/u;
const isComment = (l) => /^\s*(\/\/|\*|\/\*|\{\/\*)/.test(l);

function check(files) {
  fails.length = 0;
  const css = files["src/app/globals.css"], zh = files["src/components/hsk/Zh.tsx"], layout = files["src/app/layout.tsx"];
  const zhStack = (/--font-zh:\s*([^;]+);/.exec(css) ?? [])[1] ?? "";
  for (const font of ["PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC"]) ok(zhStack.includes(`"${font}"`), `--font-zh names "${font}"`);
  ok(/\.zh\s*\{[^}]*font-family:\s*var\(--font-zh\)/.test(css), ".zh uses the CJK font stack");
  ok(/html\[data-pinyin="off"\] \.py/.test(css) && /html\[data-pinyin="off"\] \.zh ruby rt/.test(css), "pinyin hides when the learner turns it off");
  ok(/<Tag lang="zh-CN"/.test(zh) && /className=\{`zh /.test(zh) && /className="py"/.test(zh), "<Zh> sets lang=zh-CN, the zh class and the pinyin line");
  ok(/PINYIN_BOOT_SCRIPT/.test(layout) && /dangerouslySetInnerHTML=\{\{ __html: PINYIN_BOOT_SCRIPT \}\}/.test(layout), "the pinyin choice is applied before first paint");
  ok(Object.keys(files).some((p) => p.endsWith("PinyinToggle.tsx")) && Object.entries(files).filter(([p]) => p.startsWith("src/app/(app)/practice")).some(([, t]) => /<PinyinToggle \/>/.test(t)), "practice pages offer the pinyin switch");

  for (const [p, t] of Object.entries(files)) {
    if (!p.endsWith(".tsx")) continue;
    const L = t.split(/\r?\n/);
    L.forEach((l, i) => {
      if (isComment(l)) return;
      if (HAN.test(l) && !L.slice(Math.max(0, i - 6), i + 1).some((x) => /lang="zh-CN"|<Zh\b|text=\{\{\s*zh:/.test(x))) ok(false, `${p}:${i + 1} Chinese without lang="zh-CN": ${l.trim().slice(0, 70)}`);
      if (i > 0 && /^\s*<(Link|a|strong|em|BySignIn|Zh)\b/.test(l) && /[A-Za-z0-9.,!?:;)]\s*$/.test(L[i - 1]) && !/[>{}]\s*$/.test(L[i - 1]) && !isComment(L[i - 1]) && !/=\s*$|=>\s*$|\?\s*$|:\s*$|&&\s*$|\(\s*$|,\s*$/.test(L[i - 1]) && !/^\s*(import|export|const|let|return|if|type|interface)\b/.test(L[i - 1]) && /^\s*[^<{(/*]/.test(L[i - 1]) && !/^\s*[\w.]+=/.test(L[i - 1]) && !/^\s*[a-zA-Z-]+="/.test(L[i - 1]))
        ok(false, `${p}:${i + 1} text glued to the element on the next line (add {" "}): ${L[i - 1].trim().slice(-40)} | ${l.trim().slice(0, 30)}`);
      if (/<select\b/.test(l)) { const tag = L.slice(i, i + 6).join(" "); ok(/max-w-full/.test(tag), `${p}:${i + 1} <select> without max-w-full (430 px)`); }
      if (/<table\b/.test(l)) ok(L.slice(Math.max(0, i - 3), i).some((x) => /overflow-x-auto/.test(x)), `${p}:${i + 1} <table> not inside overflow-x-auto (430 px)`);
      if (/<img\b/.test(l)) { const tag = L.slice(i, i + 3).join(" "); ok(/max-w-full/.test(tag) || /width=\{[^}]+\} height=\{/.test(tag), `${p}:${i + 1} <img> without max-w-full (430 px)`); }
    });
  }
  return fails.length;
}

const all = [...walk(join(ROOT, "src/app")), ...walk(join(ROOT, "src/components"))];
const files = Object.fromEntries([...all.map((f) => [rel(f), readFileSync(f, "utf8")]), ["src/app/globals.css", readFileSync(join(ROOT, "src/app/globals.css"), "utf8")]]);

if (process.argv.includes("--red")) {
  if (check(files)) { console.log(fails.join("\n") + "\nclean tree is RED; a planted fault proves nothing"); process.exit(1); }
  const P = (f, a, b) => ({ ...files, [f]: files[f].replace(a, b) });
  const plants = [
    ["the CJK stack loses Microsoft YaHei", P("src/app/globals.css", '--font-zh: "PingFang SC", "Microsoft YaHei",', '--font-zh: "PingFang SC",')],
    ["<Zh> drops lang", P("src/components/hsk/Zh.tsx", '<Tag lang="zh-CN"', "<Tag")],
    ["pinyin can no longer be hidden", P("src/app/globals.css", 'html[data-pinyin="off"] .py {', "html.never .py {")],
    ["Chinese text without lang", P("src/app/hsk-3-0/page.tsx", "<h1 className=\"mt-2 text-4xl font-semibold text-almi-ink\">The new HSK, level by level</h1>", "<h1 className=\"mt-2 text-4xl font-semibold text-almi-ink\">新汉语水平考试</h1>")],
    ["a sentence glued to a link", P("src/app/page.tsx", "We are not affiliated with CTI, and CTI does not endorse this site.{\" \"}", "We are not affiliated with CTI, and CTI does not endorse this site.")],
    ["a select wider than 430", P("src/app/(app)/account/page.tsx", "min-h-[40px] w-full min-w-0 max-w-full rounded-md", "min-h-[40px] rounded-md")],
    ["a table that can overflow", P("src/components/hsk/PaperTable.tsx", '<div className="max-w-full overflow-x-auto">', "<div>")],
  ];
  let blind = 0;
  for (const [name, copy] of plants) {
    if (JSON.stringify(copy) === JSON.stringify(files)) { console.log(`  planted fault did not apply: ${name}`); blind++; continue; }
    if (!check(copy)) { console.log(`  BLIND: ${name}`); blind++; }
  }
  console.log(blind ? `\nHSK TEXT --red: ${blind} planted fault(s) NOT caught` : `\nHSK TEXT --red: all ${plants.length} planted faults caught`);
  process.exit(blind ? 1 : 0);
}
check(files);
for (const f of fails) console.log(`  [FAIL] ${f}`);
console.log(fails.length ? `\nHSK TEXT GATE FAIL (${fails.length})` : `\nHSK TEXT GATE PASS (${all.length} files)`);
process.exit(fails.length ? 1 : 0);
