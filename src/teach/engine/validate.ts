// VALIDATION · the same function refuses a bad pack at import and a bad bundle in the build. A lesson ships only when it is complete in
// EVERY explanation language, names a checker who is not its author, and every clip was ear-checked for the text as it is now.
import { CEFR, UI_LANGS, type Explain, type Lesson, type Option, type PlacementItem, type Provenance, type Target, type TeachBundle, type TeachConfig } from "./types";
import { PER_LEVEL } from "./placement";

/** Words that mark test material. One of these anywhere in a served bundle fails the build. */
export const FIXTURE_MARK = /[Ff]ixture|FIXTURE|[Pp]laceholder|[Ll]orem ipsum|\bTODO\b|\bTBD\b/; // case matters: "todo" is a real word in some languages
export const MIN = { words: 5, grammar: 1, exercises: 6, speaking: 3, dialogues: 1 };
const ARABIC = /\p{Script=Arabic}/u;

export function validateTeach(b: TeachBundle, cfg: TeachConfig, opts: { needAudio: boolean; allowFixture?: boolean }): string[] {
  const errs: string[] = [], bad = (m: string) => { errs.push(m); };
  if (!b || !Array.isArray(b.lessons) || !Array.isArray(b.placement)) return ["teach bundle: lessons and placement must be lists"];
  if (!opts.allowFixture && FIXTURE_MARK.test(JSON.stringify(b))) bad("test or placeholder material in the teach bundle");
  if (b.packVersion === null) {
    if (b.lessons.length || b.placement.length || Object.keys(b.audio ?? {}).length) bad("teach content present but no verified pack version");
    return errs;
  }
  const ids = new Set<string>(), uniq = (id: string, w: string) => { if (!/^[a-z0-9-]+$/.test(id ?? "")) bad(`${w}: id "${id}" must be lower-case letters, digits and dashes`); if (ids.has(id)) bad(`${w}: id "${id}" used twice`); ids.add(id); };
  const explain = (e: Explain | undefined, w: string) => {
    for (const l of UI_LANGS) if (typeof e?.[l] !== "string" || !e[l].trim()) bad(`${w}: explanation missing in ${l}`);
    if (e?.["ur-Latn"] && ARABIC.test(e["ur-Latn"])) bad(`${w}: ur-Latn must be in Roman letters`);
    if (e?.ar && !ARABIC.test(e.ar)) bad(`${w}: ar has no Arabic text`);
  };
  const target = (t: Target | undefined, lv: Lesson["level"], w: string, audio: boolean) => {
    if (typeof t?.text !== "string" || !t.text.trim()) { bad(`${w}: text missing`); return; }
    errs.push(...cfg.checkTarget(t, lv, w));
    if (t.gloss) explain(t.gloss, `${w}.gloss`);
    if (audio && opts.needAudio && !t.audio) bad(`${w}: needs a clip id`);
    if (t.audio && opts.needAudio) {
      const a = b.audio?.[t.audio];
      if (!a || a.earCheck !== "PASS") bad(`${w}: clip ${t.audio} not rendered and ear-checked`);
      else if (a.text !== t.text) bad(`${w}: clip ${t.audio} was made for another text`);
    }
  };
  const prov = (p: Provenance | undefined, w: string) => {
    if (!p?.author?.trim() || !p.verifiedBy?.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(p.verifiedOn ?? "")) bad(`${w}: provenance (author, verifiedBy, verifiedOn) incomplete`);
    else if (p.author.trim().toLowerCase() === p.verifiedBy.trim().toLowerCase()) bad(`${w}: author and verifier are the same`);
  };
  const choice = (o: Option[] | undefined, k: number, lv: Lesson["level"], w: string, min: number) => {
    if (!Array.isArray(o) || o.length < min) { bad(`${w}: at least ${min} options`); return; }
    o.forEach((x, i) => { const y = `${w}.options[${i}]`; if ("text" in x) target(x, lv, y, false); else if ("say" in x) explain(x.say, y); else if (!x.reading?.trim()) bad(`${y}: empty`); });
    // in EVERY language: two different words with the same translation would make two right answers
    for (const l of UI_LANGS) if (new Set(o.map((x) => ("text" in x ? x.text : "say" in x ? x.say?.[l] : x.reading)?.trim())).size !== o.length) bad(`${w}: two options are identical (${l})`);
    if (!Number.isInteger(k) || k < 0 || k >= o.length) bad(`${w}: key out of range`);
  };

  for (const [lv, e] of Object.entries(b.examLevels ?? {})) if (!(CEFR as readonly string[]).includes(lv) || !e?.name?.trim() || !/^https:\/\//.test(e.source ?? "")) bad(`examLevels.${lv}: needs a name and an https source`);
  for (const l of CEFR) { const n = b.placement.filter((i) => i.level === l).length; if (n && n < PER_LEVEL) bad(`placement ${l}: ${n} questions, ${PER_LEVEL} needed`); }
  if (b.lessons.length && !b.placement.length) bad("lessons without a placement test");
  b.placement.forEach((i: PlacementItem) => { const w = `placement ${i.id}`; uniq(i.id, w); if (!CEFR.includes(i.level)) bad(`${w}: unknown level`); explain(i.prompt, `${w}.prompt`); if (i.show) target(i.show, i.level, `${w}.show`, false); choice(i.options, i.correct, i.level, w, 3); prov(i.provenance, w); });
  // a placement whose keys sit mostly in one place can be passed by guessing it
  for (const l of CEFR) { const ks = b.placement.filter((i) => i.level === l).map((i) => i.correct); if (ks.length >= PER_LEVEL && new Set(ks).size < 2) bad(`placement ${l}: every key is at the same place`); }

  const orders = new Set<string>(), taught = new Set<string>();
  const sorted = [...b.lessons].sort((x, y) => CEFR.indexOf(x.level) - CEFR.indexOf(y.level) || x.order - y.order);
  for (const l of sorted) {
    const w = `lesson ${l.id}`; uniq(l.id, w);
    if (!CEFR.includes(l.level)) { bad(`${w}: unknown level ${l.level}`); continue; }
    if (!Number.isInteger(l.order) || l.order < 1 || orders.has(`${l.level}${l.order}`)) bad(`${w}: order must be a whole number used once in ${l.level}`); orders.add(`${l.level}${l.order}`);
    explain(l.title, `${w}.title`); explain(l.goal, `${w}.goal`); prov(l.provenance, w);
    for (const k of Object.keys(MIN) as (keyof typeof MIN)[]) if (!Array.isArray(l[k]) || l[k].length < MIN[k]) bad(`${w}: ${l[k]?.length ?? 0} ${k}, at least ${MIN[k]}`);
    (l.words ?? []).forEach((x) => { uniq(x.id, w); taught.add(x.id); target(x, l.level, `${w} word ${x.id}`, true); explain(x.gloss, `${w} word ${x.id}.gloss`); });
    (l.grammar ?? []).forEach((g) => { const y = `${w} grammar ${g.id}`; uniq(g.id, w); taught.add(g.id); explain(g.title, `${y}.title`); explain(g.explain, `${y}.explain`); if (!g.examples?.length) bad(`${y}: no example`); (g.examples ?? []).forEach((t, i) => { target(t, l.level, `${y}.examples[${i}]`, true); explain(t.gloss, `${y}.examples[${i}].gloss`); }); });
    const voice = (v: string, y: string) => { if (!cfg.voices.includes(v)) bad(`${y}: voice "${v}" is not one of ${cfg.voices.join(", ")}`); };
    (l.dialogues ?? []).forEach((d, k) => { const y = `${w}.dialogues[${k}]`; explain(d.title, `${y}.title`); if (!(d.lines?.length >= 4)) bad(`${y}: at least 4 lines`); (d.lines ?? []).forEach((t, i) => { const z = `${y}.lines[${i}]`; target(t, l.level, z, true); explain(t.gloss, `${z}.gloss`); if (!t.speaker?.trim()) bad(`${z}: speaker missing`); voice(t.voice, z); }); });
    (l.notes ?? []).forEach((n, i) => { explain(n.title, `${w}.notes[${i}].title`); explain(n.text, `${w}.notes[${i}].text`); });
    (l.speaking ?? []).forEach((t, i) => { target(t, l.level, `${w}.speaking[${i}]`, true); explain(t.gloss, `${w}.speaking[${i}].gloss`); });
    explain(l.talk?.scene, `${w}.talk.scene`); target(l.talk?.opening, l.level, `${w}.talk.opening`, true); if (l.talk?.opening) explain(l.talk.opening.gloss, `${w}.talk.opening.gloss`); if (!l.talk?.role?.trim() || !l.talk?.aims?.length) bad(`${w}.talk: role and aims needed`);
    (l.exercises ?? []).forEach((e) => {
      const y = `${w} exercise ${e.id}`; uniq(e.id, w); explain(e.prompt, `${y}.prompt`); explain(e.why, `${y}.why`); if (e.show) target(e.show, l.level, `${y}.show`, false); if (e.hear) { if (!e.hear.length) bad(`${y}: nothing to hear`); e.hear.forEach((t, i) => { target(t, l.level, `${y}.hear[${i}]`, true); voice(t.voice, `${y}.hear[${i}]`); }); }
      if (!e.tests?.length) bad(`${y}: tests nothing`); (e.tests ?? []).forEach((t) => { if (!taught.has(t)) bad(`${y}: tests "${t}", not taught in this lesson or before`); });
      if (e.type === "CHOICE") choice(e.options, e.correct, l.level, y, 2);
      else if (e.type === "ORDER") { const n = e.pieces?.length ?? 0; (e.pieces ?? []).forEach((t, i) => target(t, l.level, `${y}.pieces[${i}]`, false)); if (n < 2 || e.order?.length !== n || [...e.order].sort((p, q) => p - q).some((v, i) => v !== i)) bad(`${y}: order must use every piece once`); else if (e.order.every((v, i) => v === i)) bad(`${y}: pieces are shown already in order`); }
      else if (e.type === "FILL") { if (!e.accepted?.length || e.accepted.some((s) => typeof s !== "string" || !s.trim())) bad(`${y}: accepted answers missing`); }
      else bad(`${y}: unknown type`);
    });
  }
  return errs;
}
