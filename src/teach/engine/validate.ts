// VALIDATION · the same function refuses a bad pack at import and a bad bundle in the build. A lesson ships only when it is complete in
// EVERY explanation language, names a checker who is not its author, and every clip was ear-checked for the text as it is now.
import { CEFR, UI_LANGS, type Explain, type Lesson, type Option, type PlacementItem, type Provenance, type Target, type TeachBundle, type TeachConfig } from "./types";

/** Words that mark test material. One of these anywhere in a served bundle fails the build. */
export const FIXTURE_MARK = /[Ff]ixture|FIXTURE|[Pp]laceholder|[Ll]orem ipsum|\bTODO\b|\bTBD\b/; // case matters: "todo" is a real word in some languages
export const MIN = { words: 5, grammar: 1, exercises: 6, speaking: 3, dialogues: 1 };
/** A real calendar day (31 February is not one). */
export const realDay = (d: unknown): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d;
const NOBODY = /\b(pending|unknown|none|n\/a|not yet|to be)\b/i;
const ARABIC = /\p{Script=Arabic}/u;

export function validateTeach(b: TeachBundle, cfg: TeachConfig, opts: { needAudio: boolean; allowFixture?: boolean }): string[] {
  const errs: string[] = [], bad = (m: string) => { errs.push(m); };
  if (!b || !Array.isArray(b.lessons) || !Array.isArray(b.placement)) return ["teach bundle: lessons and placement must be lists"];
  if (!opts.allowFixture && FIXTURE_MARK.test(JSON.stringify(b))) bad("test or placeholder material in the teach bundle");
  if (b.packVersion === null) {
    if (b.lessons.length || b.placement.length || Object.keys(b.audio ?? {}).length) bad("teach content present but no verified pack version");
    return errs;
  }
  const ids = new Set<string>(), uniq = (id: string, w: string) => { if (!/^[a-zü0-9-]+$/.test(id ?? "")) bad(`${w}: id "${id}" must be lower-case letters, digits and dashes`); if (ids.has(id)) bad(`${w}: id "${id}" used twice`); ids.add(id); };
  const explain = (e: Explain | undefined, w: string) => {
    for (const l of UI_LANGS) if (typeof e?.[l] !== "string" || !e[l].trim()) bad(`${w}: explanation missing in ${l}`);
    if (e?.["ur-Latn"] && ARABIC.test(e["ur-Latn"])) bad(`${w}: ur-Latn must be in Roman letters`);
    if (e?.ar && !ARABIC.test(e.ar)) bad(`${w}: ar has no Arabic text`);
  };
  const target = (t: Target | undefined, lv: string, w: string, audio: boolean) => {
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
    if (!p?.author?.trim() || !p.verifiedBy?.trim() || !p.verifiedOn) { bad(`${w}: provenance (author, verifiedBy, verifiedOn) incomplete`); return; }
    if (p.author.trim().toLowerCase() === p.verifiedBy.trim().toLowerCase()) bad(`${w}: author and verifier are the same`);
    if (NOBODY.test(p.verifiedBy)) bad(`${w}: not verified yet (verifiedBy "${p.verifiedBy}")`);
    if (!realDay(p.verifiedOn)) bad(`${w}: verifiedOn "${p.verifiedOn}" is not a real date`);
    else if (!realDay(b.importedAt)) bad(`${w}: the bundle has no import date to compare verifiedOn with`);
    else if (p.verifiedOn > b.importedAt) bad(`${w}: verifiedOn ${p.verifiedOn} is after the import (${b.importedAt})`);
  };
  const choice = (o: Option[] | undefined, k: number, lv: string, w: string, min: number) => {
    if (!Array.isArray(o) || o.length < min) { bad(`${w}: at least ${min} options`); return; }
    o.forEach((x, i) => { const y = `${w}.options[${i}]`; if ("text" in x) target(x, lv, y, false); else if ("say" in x) explain(x.say, y); else if (!x.reading?.trim()) bad(`${y}: empty`); });
    // in EVERY language: two different words with the same translation would make two right answers
    for (const l of UI_LANGS) if (new Set(o.map((x) => ("text" in x ? x.text : "say" in x ? x.say?.[l] : x.reading)?.trim())).size !== o.length) bad(`${w}: two options are identical (${l})`);
    if (!Number.isInteger(k) || k < 0 || k >= o.length) bad(`${w}: key out of range`);
  };

  for (const [lv, e] of Object.entries(b.examLevels ?? {})) if (!(CEFR as readonly string[]).includes(lv) || !e?.name?.trim() || !/^https:\/\//.test(e.source ?? "")) bad(`examLevels.${lv}: needs a name and an https source`);
  const pol = b.placementPolicy, levels = pol?.levels ?? [];
  if (b.placement.length && !pol) bad("placement questions without a placement policy");
  if (pol) {
    if (!levels.length || new Set(levels).size !== levels.length) bad("placement policy: levels must be a list without repeats");
    if (!Number.isInteger(pol.perLevel) || pol.perLevel < 1 || !Number.isInteger(pol.passRight) || pol.passRight < 1 || pol.passRight > pol.perLevel) bad("placement policy: the pass rule is impossible");
    if (pol.results?.length !== levels.length + 1) bad(`placement policy: ${pol.results?.length ?? 0} result messages, ${levels.length + 1} needed`);
    pol.results?.forEach((r, i) => explain(r, `placement policy.results[${i}]`)); explain(pol.offerReview, "placement policy.offerReview");
    for (const l of levels) { const n = b.placement.filter((i) => i.level === l).length; if (n !== pol.perLevel) bad(`placement ${l}: ${n} questions, ${pol.perLevel} needed`); }
  }
  if (b.lessons.length && !b.placement.length) bad("lessons without a placement test");
  b.placement.forEach((i: PlacementItem) => { const w = `placement ${i.id}`; uniq(i.id, w); if (!levels.includes(i.level)) bad(`${w}: unknown level ${i.level}`); explain(i.prompt, `${w}.prompt`); if (i.show) target(i.show, i.level, `${w}.show`, false); if (i.hear) { if (!i.hear.length) bad(`${w}: nothing to hear`); i.hear.forEach((t, n) => { target(t, i.level, `${w}.hear[${n}]`, true); if (!cfg.voices.includes(t.voice)) bad(`${w}.hear[${n}]: voice "${t.voice}" is not one of ${cfg.voices.join(", ")}`); }); } if (i.plays !== undefined && (!i.hear || !Number.isInteger(i.plays) || i.plays < 1)) bad(`${w}: plays needs a clip and a whole number from 1`); choice(i.options, i.correct, i.level, w, 3); prov(i.provenance, w); });
  if (pol?.starter) { const s = pol.starter, y = "placement policy.starter"; explain(s.message, `${y}.message`); explain(s.offer, `${y}.offer`); if (!b.placement.some((i) => i.id === s.item)) bad(`${y}: no question "${s.item}"`); if (!b.lessons.some((l) => l.id === s.lesson && l.order === 0)) bad(`${y}: no starter lesson "${s.lesson}"`); }
  // a placement whose keys sit mostly in one place can be passed by guessing it
  for (const l of levels) { const ks = b.placement.filter((i) => i.level === l).map((i) => i.correct); if (ks.length > 1 && new Set(ks).size < 2) bad(`placement ${l}: every key is at the same place`); }

  const orders = new Set<string>(), taught = new Set<string>(), before = new Set<string>();
  const sorted = [...b.lessons].sort((x, y) => CEFR.indexOf(x.level) - CEFR.indexOf(y.level) || x.order - y.order);
  for (const l of sorted) {
    const w = `lesson ${l.id}`; uniq(l.id, w); if (/ü/.test(l.id)) bad(`${w}: a lesson id is part of its web address, so no ü`);
    if (l.kind !== undefined && l.kind !== "review") bad(`${w}: unknown kind "${l.kind}"`);
    if (!CEFR.includes(l.level)) { bad(`${w}: unknown level ${l.level}`); continue; }
    if (!Number.isInteger(l.order) || l.order < 0 || orders.has(`${l.level}${l.order}`)) bad(`${w}: order must be a whole number used once in ${l.level}`); orders.add(`${l.level}${l.order}`);
    explain(l.title, `${w}.title`); explain(l.goal, `${w}.goal`); prov(l.provenance, w);
    for (const k of Object.keys(MIN) as (keyof typeof MIN)[]) if (!Array.isArray(l[k]) || l[k].length < (l.kind === "review" && (k === "words" || k === "grammar") ? 0 : MIN[k])) bad(`${w}: ${l[k]?.length ?? 0} ${k}, at least ${MIN[k]}`);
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
      if (l.kind === "review" ? !e.back?.length || new Set(e.back).size !== e.back.length || e.back.some((id) => !before.has(id)) : e.back) bad(`${y}: ${l.kind === "review" ? "a review question must name the earlier lessons that taught it" : "only a review question sends the learner back"}`);
      if (e.type === "CHOICE") choice(e.options, e.correct, l.level, y, 2);
      else if (e.type === "ORDER") { const n = e.pieces?.length ?? 0; (e.pieces ?? []).forEach((t, i) => target(t, l.level, `${y}.pieces[${i}]`, false)); if (n < 2 || e.order?.length !== n || [...e.order].sort((p, q) => p - q).some((v, i) => v !== i)) bad(`${y}: order must use every piece once`); else if (e.order.every((v, i) => v === i)) bad(`${y}: pieces are shown already in order`); }
      else if (e.type === "FILL") { if (!e.accepted?.length || e.accepted.some((s) => typeof s !== "string" || !s.trim())) bad(`${y}: accepted answers missing`); }
      else bad(`${y}: unknown type`);
    });
    if (l.kind !== "review") before.add(l.id);
  }
  return errs;
}
