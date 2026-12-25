// The AI feedback prompt for productive HSK tasks — built once, from the SERVER-loaded item only.
import { prisma } from "@/lib/prisma";
import type { TasteAiKind } from "@/lib/billing/taste";
import { LEVELS, SKILL_LABEL } from "./levels";
import { MAX_ANSWER_CHARS } from "./mark-cap";
import type { HskItem } from "./types";

export type Band = "CLEAR" | "BORDERLINE" | "BELOW";
const BANDS: Band[] = ["CLEAR", "BORDERLINE", "BELOW"];
export interface AiFeedback {
  band: Band;
  summary: string;
  strengths: string[];
  improvements: string[];
}

export const aiFeatureFor = (kind: TasteAiKind) => (kind === "SPEAKING" ? "hsk.grade.speaking" : "hsk.grade.writing");

/** AI checks of a kind this account already RECEIVED (a success row is written only after the model answered). */
export function countAiScored(userId: string, kind: TasteAiKind): Promise<number> {
  return prisma.aICostLedger.count({ where: { userId, success: true, feature: aiFeatureFor(kind) } });
}

export function buildGradePrompt(item: HskItem, response: string): { system: string; user: string } {
  const level = LEVELS.find((l) => l.level === item.level)!;
  const spoken = item.taskType.startsWith("SPEAKING_") || item.taskType === "TRANSLATION_SPOKEN";
  const system = [
    `You are an experienced examiner of Mandarin Chinese for learners preparing for ${level.name} of HSK 3.0 (CTI).`,
    `Judge the learner's answer ONLY against the task and the criteria given, at ${level.name}. Answers should be in simplified Chinese.`,
    spoken
      ? "This is a SPEAKING task; the learner typed what they said, so judge content, organisation, vocabulary and grammar, never pronunciation or tones."
      : `This is a ${SKILL_LABEL[item.skill].toUpperCase()} task; judge task completion, organisation, vocabulary, grammar and character accuracy.`,
    "This is a practice estimate, never an HSK score; never give a number of points or a predicted HSK result.",
    "Write the feedback in English; quote Chinese words in simplified characters where useful. Reply with STRICT JSON only, in this shape:",
    '{"band":"CLEAR|BORDERLINE|BELOW","summary":"1-2 sentences","strengths":["..."],"improvements":["..."]}',
    `CLEAR = comfortably meets the criteria at ${level.name}; BORDERLINE = partly; BELOW = not yet.`,
  ].join(" ");
  const user = [
    `Task: ${item.instruction.en}${item.instruction.zh ? ` (${item.instruction.zh})` : ""}`,
    item.stimulus ? `Material: ${item.stimulus.zh}` : null,
    item.question ? `Question: ${item.question.zh}` : null,
    item.source ? `Text to translate (${item.source.lang}): ${item.source.text}` : null,
    item.audio ? `Recording the learner heard: ${item.audio.lines.map((l) => l.zh).join(" ")}` : null,
    item.length ? `Length asked: ${item.length.minChars} to ${item.length.maxChars} characters.` : null,
    item.criteria?.length ? `Criteria:\n- ${item.criteria.join("\n- ")}` : null,
    `\nLearner's answer:\n"""${response.slice(0, MAX_ANSWER_CHARS)}"""`,
  ].filter(Boolean).join("\n");
  return { system, user };
}

export function parseFeedback(raw: string): AiFeedback | null {
  const s = raw.indexOf("{"), e = raw.lastIndexOf("}");
  if (s < 0 || e <= s) return null;
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(raw.slice(s, e + 1));
  } catch {
    return null;
  }
  const band = typeof o.band === "string" ? (o.band.toUpperCase() as Band) : null;
  const summary = typeof o.summary === "string" ? o.summary.trim() : "";
  if (!band || !BANDS.includes(band) || !summary) return null;
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x.trim()).slice(0, 5) : []);
  return { band, summary, strengths: list(o.strengths), improvements: list(o.improvements) };
}
