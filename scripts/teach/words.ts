// THE WORD CHECK. Every Chinese text of a lesson must be made only of words the learner's level allows:
//   1. the official HSK 3.0 word list of that level and below (words-hsk.json, taken from CTI's syllabus),
//   2. the names the pack declares (declaredNames: 王, 阿里 …),
//   3. the grammar forms the pack declares WITH their place in the official grammar outline (declaredGrammarForms: 杯, 上边 …).
// A text passes when it can be cut completely into such words. Used by the importer and, for the served bundle, by the gate.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Explain, Lesson, PlacementItem, Target, TeachBundle } from "../../src/teach/engine/types";

export type Declared = { word: string; reading: string; type: string; gloss: Explain; source?: string };
export type DeclaredFile = { declaredNames?: Declared[]; declaredGrammarForms?: Declared[] };

const LIST = JSON.parse(readFileSync(join(process.cwd(), "scripts/teach/words-hsk.json"), "utf8")) as { levels: Record<string, string[]> };
/** The word list a file's level is checked against: the lessons filed as A1 are the HSK Level 1 course (the pack says so). Not a mapping for learners. */
const LIST_OF: Record<string, number> = { A1: 1, HSK1: 1, HSK2: 2, HSK3: 3 };

/** Problems in the declared lists themselves. */
export function checkDeclared(d: DeclaredFile): string[] {
  const errs: string[] = [];
  for (const [kind, list] of Object.entries({ declaredNames: d.declaredNames ?? [], declaredGrammarForms: d.declaredGrammarForms ?? [] })) for (const x of list) {
    if (!x.word?.trim() || !x.reading?.trim() || !x.type?.trim() || !x.gloss?.en?.trim()) errs.push(`${kind}: "${x.word}" needs word, reading, type and gloss`);
    if (kind === "declaredGrammarForms" && !x.source?.trim()) errs.push(`${kind}: "${x.word}" needs its source in the official grammar outline`);
  }
  return errs;
}
export const declaredWords = (d: DeclaredFile) => [...new Set([...(d.declaredNames ?? []), ...(d.declaredGrammarForms ?? [])].map((x) => x.word))].sort();

/** The first part of the text that no allowed word covers, or null when the whole text is covered. */
export function outside(text: string, words: Set<string>): string | null {
  for (const run of text.match(/[\p{Script=Han}〇]+/gu) ?? []) {
    const c = [...run], ok = new Array<boolean>(c.length + 1).fill(false); ok[0] = true; let far = 0;
    for (let i = 0; i < c.length; i++) if (ok[i]) for (let n = 1; n <= 6 && i + n <= c.length; n++) if (words.has(c.slice(i, i + n).join(""))) { ok[i + n] = true; far = Math.max(far, i + n); }
    if (!ok[c.length]) return c.slice(far).join("");
  }
  return null;
}

export function checkWords(b: Pick<TeachBundle, "lessons" | "placement">, declared: string[]): string[] {
  const errs: string[] = [], sets = new Map<number, Set<string>>();
  const allowed = (level: string) => { const n = LIST_OF[level]; if (!n) return null; if (!sets.has(n)) sets.set(n, new Set([...declared, ...Array.from({ length: n }, (_, i) => LIST.levels[String(i + 1)]).flat()])); return sets.get(n)!; };
  const one = (text: string | undefined, level: string, w: string) => { const s = allowed(level); if (!s) { errs.push(`${w}: no official word list for level ${level}`); return; } const x = text ? outside(text, s) : null; if (x) errs.push(`${w}: "${x}" in "${text}" is not in the official list, a declared name or a declared grammar form`); };
  const all = (ts: (Target | undefined)[] | undefined, level: string, w: string) => ts?.forEach((t) => one(t?.text, level, w));
  const texts = (os: PlacementItem["options"] | undefined) => (os ?? []).filter((o): o is Target => "text" in o);
  for (const l of b.lessons as Lesson[]) {
    all(l.words, l.level, `lesson ${l.id} words`); l.grammar?.forEach((g) => all(g.examples, l.level, `lesson ${l.id} grammar ${g.id}`)); l.dialogues?.forEach((d) => all(d.lines, l.level, `lesson ${l.id} dialogue`)); all(l.speaking, l.level, `lesson ${l.id} speaking`); all([l.talk?.opening], l.level, `lesson ${l.id} talk`);
    l.exercises?.forEach((e) => { const w = `lesson ${l.id} exercise ${e.id}`; all([e.show, ...(e.hear ?? [])], l.level, w); if (e.type === "CHOICE") all(texts(e.options), l.level, w); else if (e.type === "ORDER") all(e.pieces, l.level, w); else e.accepted?.forEach((t) => one(t, l.level, w)); });
  }
  for (const i of b.placement) all([i.show, ...texts(i.options)], i.level, `placement ${i.id}`);
  return errs;
}
