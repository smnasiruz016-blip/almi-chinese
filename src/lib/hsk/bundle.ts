// The served bundle. Every count a page shows comes from HERE, so a page can never claim practice that does not exist:
// with no pack imported (packVersion null) every count is 0 and every surface says the practice is coming.
// The JSON is IMPORTED (not read from disk at request time), so the bundler always ships it with the code that reads it.

import raw from "@/data/hsk/bundle.json";
import type { Bundle, HskItem } from "./types";
import type { HskLevel, HskSkill } from "./levels";

export const BUNDLE = raw as unknown as Bundle;
export const PACK_IN = BUNDLE.packVersion !== null && BUNDLE.items.length > 0;

/** The line every surface shows while the pack is not in. One wording, used everywhere. */
export const COMING_LINE = "Practice questions are coming. They are being written and checked now; nothing is shown until every item has been verified.";

export function itemsFor(level: HskLevel, skill: HskSkill): HskItem[] {
  return BUNDLE.items.filter((i) => i.level === level && i.skill === skill);
}

export function countFor(level: HskLevel, skill?: HskSkill): number {
  return BUNDLE.items.filter((i) => i.level === level && (!skill || i.skill === skill)).length;
}

export function itemById(id: string): HskItem | null {
  return BUNDLE.items.find((i) => i.id === id) ?? null;
}

export function wordsFor(level: HskLevel) {
  return BUNDLE.words[level] ?? [];
}

export function charactersFor(level: HskLevel) {
  return BUNDLE.characters[level] ?? [];
}

export function audioUrl(id: string): string | null {
  const a = BUNDLE.audio[id];
  return a && a.earCheck === "PASS" ? `/hsk/audio/${a.file}` : null;
}

/** What the browser may see BEFORE the learner answers: no key, no explanation, no model answer, no audio transcript. */
export type ClientItem = Omit<HskItem, "answer" | "explanation" | "modelAnswer" | "audio" | "provenance"> & { audioUrl: string | null };

export function toClient(it: HskItem): ClientItem {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { answer, explanation, modelAnswer, audio, provenance, ...rest } = it;
  return { ...rest, audioUrl: audio ? audioUrl(audio.id) : null };
}
