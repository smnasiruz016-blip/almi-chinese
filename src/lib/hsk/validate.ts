// Pure validation of pack items. Used by the importer (refuses a bad pack) and by the bundle gate (refuses a bad bundle).
// No fs, no network: the same function judges the pack on the owner's PC and the bundle in the Vercel build.

import { LEVELS, type HskLevel, type HskSkill } from "./levels";
import { LEVEL_FACTS } from "./facts";
import { VOICES, isObjective, type HskItem, type TaskType, type Zh, type Bundle } from "./types";

/** Which task types each skill may carry, per level. Speaking types follow CTI's section names per level. */
export function allowedTypes(level: HskLevel, skill: HskSkill): TaskType[] {
  const adv = level === "HSK7_9";
  switch (skill) {
    case "LISTENING":
    case "READING":
      return ["MCQ_SINGLE", "TRUE_FALSE", "MATCHING", "ORDERING", "CHAR_FILL", ...(adv ? (["SHORT_ANSWER"] as TaskType[]) : [])];
    case "WRITING":
      return ["CHAR_FILL", "ORDERING", "WRITING_PROMPT"];
    case "SPEAKING":
      if (level === "HSK3") return ["SPEAKING_REPEAT", "SPEAKING_PICTURE", "SPEAKING_ANSWER"];
      if (adv) return ["SPEAKING_RETELL", "SPEAKING_ANSWER", "SPEAKING_PICTURE"];
      return ["SPEAKING_RETELL", "SPEAKING_PICTURE", "SPEAKING_ANSWER"];
    case "TRANSLATION":
      return ["TRANSLATION_WRITTEN", "TRANSLATION_SPOKEN"];
  }
}

/** The section labels an item may use: the ones CTI lists for that level and skill. */
export function allowedSections(level: HskLevel, skill: HskSkill): string[] {
  const f = LEVEL_FACTS[level];
  if (skill === "SPEAKING" && f.speaking) return f.speaking.sections.map((s) => s.name);
  return f.papers.find((p) => p.skill === skill)?.sections.map((s) => s.name) ?? [];
}

const HAN = /\p{Script=Han}/u;
/** Traditional-only characters that must never appear in simplified text (a short, high-frequency sample; the pack's own
 *  checker is the real guard, this catches a whole traditional file slipping in). */
const TRADITIONAL = /[們個這來時說對會為學國過後麼還開長點樣當經電話見現頭請問題東車書讀寫聽語買賣錢飯館歲]/u;
/** Tone NUMBERS after a pinyin syllable (ni3, hao3) — the pack must use tone marks. */
const TONE_NUMBER = /[a-zü]+[1-5]\b/i;
const TONE_MARK = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/;

export function checkZh(z: unknown, where: string, errs: string[], opts: { needPinyin?: boolean } = {}): z is Zh {
  if (!z || typeof z !== "object" || typeof (z as Zh).zh !== "string" || !(z as Zh).zh.trim()) {
    errs.push(`${where}: missing Chinese text`);
    return false;
  }
  const v = z as Zh;
  if (!HAN.test(v.zh)) errs.push(`${where}: "zh" has no Chinese characters`);
  if (TRADITIONAL.test(v.zh)) errs.push(`${where}: traditional character in "${v.zh.slice(0, 20)}" (simplified only)`);
  if (v.pinyin !== undefined) {
    if (TONE_NUMBER.test(v.pinyin)) errs.push(`${where}: pinyin uses tone numbers ("${v.pinyin.slice(0, 20)}"), tone marks only`);
    if (HAN.test(v.pinyin)) errs.push(`${where}: pinyin contains Chinese characters`);
  }
  if (opts.needPinyin && !v.pinyin) errs.push(`${where}: pinyin missing`);
  if (opts.needPinyin && v.pinyin && !TONE_MARK.test(v.pinyin) && /[a-z]{2,}/i.test(v.pinyin)) {
    // a line of pinyin with not a single tone mark is almost certainly toneless input; neutral-tone-only lines are rare
    errs.push(`${where}: pinyin has no tone marks ("${v.pinyin.slice(0, 20)}")`);
  }
  return true;
}

const ID = /^hsk(1|2|3|4|5|6|7-9)-(listening|reading|writing|speaking|translation)-\d{3}$/;
const LEVEL_IN_ID: Record<string, HskLevel> = { "1": "HSK1", "2": "HSK2", "3": "HSK3", "4": "HSK4", "5": "HSK5", "6": "HSK6", "7-9": "HSK7_9" };

/** Errors for one item. Empty = valid. */
export function validateItem(it: HskItem): string[] {
  const errs: string[] = [];
  const w = it?.id ?? "(no id)";
  if (!it || typeof it !== "object") return ["item is not an object"];
  const m = ID.exec(it.id ?? "");
  if (!m) errs.push(`${w}: id must look like hsk3-reading-001`);
  const meta = LEVELS.find((l) => l.level === it.level);
  if (!meta) return [...errs, `${w}: unknown level ${it.level}`];
  if (m && (LEVEL_IN_ID[m[1]] !== it.level || m[2] !== String(it.skill).toLowerCase())) errs.push(`${w}: id does not match level/skill`);
  if (!meta.skills.includes(it.skill)) errs.push(`${w}: ${meta.name} has no ${it.skill} paper`);
  else {
    if (!allowedTypes(it.level, it.skill).includes(it.taskType)) errs.push(`${w}: ${it.taskType} is not a ${meta.name} ${it.skill} task type`);
    if (!allowedSections(it.level, it.skill).includes(it.section)) errs.push(`${w}: section "${it.section}" is not a CTI section for ${meta.name} ${it.skill}`);
  }
  if (!it.instruction?.en?.trim()) errs.push(`${w}: instruction.en missing`);
  if (!it.provenance?.author || !it.provenance?.verifiedBy || !/^\d{4}-\d{2}-\d{2}$/.test(it.provenance?.verifiedOn ?? "")) errs.push(`${w}: provenance (author, verifiedBy, verifiedOn YYYY-MM-DD) incomplete`);
  if (it.provenance && it.provenance.author === it.provenance.verifiedBy) errs.push(`${w}: author and verifier are the same`);

  const low = it.level === "HSK1" || it.level === "HSK2" || it.level === "HSK3";
  if (it.stimulus) checkZh(it.stimulus, `${w}.stimulus`, errs, { needPinyin: low });
  if (it.question) checkZh(it.question, `${w}.question`, errs, { needPinyin: low });
  (it.options ?? []).forEach((o, i) => checkZh(o, `${w}.options[${i}]`, errs, { needPinyin: low }));
  (it.left ?? []).forEach((o, i) => checkZh(o, `${w}.left[${i}]`, errs));
  (it.right ?? []).forEach((o, i) => checkZh(o, `${w}.right[${i}]`, errs));
  (it.chunks ?? []).forEach((o, i) => checkZh(o, `${w}.chunks[${i}]`, errs, { needPinyin: low }));
  if (it.modelAnswer) checkZh(it.modelAnswer, `${w}.modelAnswer`, errs);

  if (it.skill === "LISTENING" || it.taskType === "SPEAKING_REPEAT" || it.taskType === "SPEAKING_RETELL" || it.taskType === "TRANSLATION_SPOKEN") {
    if (!it.audio) errs.push(`${w}: a ${it.taskType} ${it.skill} task needs an audio script`);
  }
  if (it.audio) {
    if (!/^[a-z0-9-]+$/.test(it.audio.id ?? "")) errs.push(`${w}.audio.id must be lower-case letters, digits and dashes`);
    if (!Array.isArray(it.audio.lines) || !it.audio.lines.length) errs.push(`${w}.audio: no lines`);
    (it.audio.lines ?? []).forEach((l, i) => {
      if (!(l.voice in VOICES)) errs.push(`${w}.audio.lines[${i}]: voice "${l.voice}" is not one of ${Object.keys(VOICES).join(", ")}`);
      if (typeof l.zh !== "string" || !HAN.test(l.zh)) errs.push(`${w}.audio.lines[${i}]: no Chinese text`);
      else if (TRADITIONAL.test(l.zh)) errs.push(`${w}.audio.lines[${i}]: traditional character`);
      if (/[A-Za-z]{2,}\s*[:：]/.test(l.zh ?? "") || /^\s*[男女甲乙]\s*[:：]/.test(l.zh ?? "")) errs.push(`${w}.audio.lines[${i}]: a speaker label would be read aloud`);
    });
  }
  if (it.taskType === "SPEAKING_PICTURE" && !it.image) errs.push(`${w}: Picture Description needs an image`);
  if (it.image && (!/^[a-z0-9-]+\.(webp|png|jpg|svg)$/.test(it.image.file ?? "") || !it.image.alt?.trim())) errs.push(`${w}.image: file name (lower-case, .webp/.png/.jpg/.svg) and alt text required`);

  if (isObjective(it.taskType)) {
    const a = it.answer;
    if (!a || a.type !== it.taskType) errs.push(`${w}: answer missing or of the wrong type`);
    else if (a.type === "MCQ_SINGLE" || a.type === "TRUE_FALSE") {
      const n = it.options?.length ?? 0;
      if (a.type === "MCQ_SINGLE" && n < 3) errs.push(`${w}: MCQ needs at least 3 options`);
      if (a.type === "TRUE_FALSE" && n !== 2) errs.push(`${w}: TRUE_FALSE needs exactly 2 options`);
      if (!Number.isInteger(a.correctIndex) || a.correctIndex < 0 || a.correctIndex >= n) errs.push(`${w}: correctIndex out of range`);
      const texts = (it.options ?? []).map((o) => o.zh.trim());
      if (new Set(texts).size !== texts.length) errs.push(`${w}: two options are identical`);
    } else if (a.type === "MATCHING") {
      const L = it.left?.length ?? 0, R = it.right?.length ?? 0;
      if (!L || !R) errs.push(`${w}: MATCHING needs left and right`);
      const ls = new Set(a.pairs.map((p) => p[0])), rs = new Set(a.pairs.map((p) => p[1]));
      if (a.pairs.length !== L || ls.size !== L || rs.size !== L || a.pairs.some(([l, r]) => l < 0 || l >= L || r < 0 || r >= R)) errs.push(`${w}: MATCHING pairs must use every left once and distinct rights`);
    } else if (a.type === "ORDERING") {
      const n = it.chunks?.length ?? 0;
      const sorted = [...a.order].sort((x, y) => x - y);
      if (n < 2 || a.order.length !== n || sorted.some((v, i) => v !== i)) errs.push(`${w}: ORDERING order must be a permutation of the chunk indexes`);
      if (n >= 2 && a.order.every((v, i) => v === i)) errs.push(`${w}: ORDERING chunks are shown already in the right order`);
    } else if (a.type === "CHAR_FILL") {
      if (!Array.isArray(a.accepted) || !a.accepted.length || a.accepted.some((s) => typeof s !== "string" || !HAN.test(s))) errs.push(`${w}: CHAR_FILL needs accepted answers in Chinese characters`);
    }
  } else {
    if (it.answer) errs.push(`${w}: a productive task must not carry an answer key`);
    if (!Array.isArray(it.criteria) || !it.criteria.length) errs.push(`${w}: criteria missing`);
    if (!it.modelAnswer) errs.push(`${w}: model answer missing`);
    if (it.taskType.startsWith("TRANSLATION_") && (!it.source?.text?.trim() || !it.source?.lang)) errs.push(`${w}: translation needs a source text and its language`);
    if (it.length && !(it.length.minChars > 0 && it.length.maxChars >= it.length.minChars)) errs.push(`${w}: length band invalid`);
  }
  return errs;
}

/** Errors for a whole bundle (ids unique, audio rendered + ear-checked for every script). Empty = valid. */
export function validateBundle(b: Bundle): string[] {
  const errs: string[] = [];
  if (!b || !Array.isArray(b.items)) return ["bundle has no items array"];
  if (b.packVersion === null) {
    if (b.items.length) errs.push("items present but packVersion is null");
    return errs;
  }
  const seen = new Set<string>();
  for (const it of b.items) {
    if (seen.has(it.id)) errs.push(`${it.id}: duplicate id`);
    seen.add(it.id);
    errs.push(...validateItem(it));
    if (it.audio) {
      const a = b.audio?.[it.audio.id];
      if (!a) errs.push(`${it.id}: audio ${it.audio.id} not rendered`);
      else if (a.earCheck !== "PASS") errs.push(`${it.id}: audio ${it.audio.id} not ear-checked`);
    }
  }
  return errs;
}
