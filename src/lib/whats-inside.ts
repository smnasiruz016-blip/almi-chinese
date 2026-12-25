// WHAT IS INSIDE NOW, in one place. Every count comes from the served lessons and every limit from the code that enforces it, so no page
// can promise more than a learner gets. What needs the practice pack is said only when the pack is in (PACK_IN).
import { DAILY_TURNS } from "@/teach/engine/cap";
import { PACK_IN } from "@/lib/hsk/bundle";
import { DAILY_MARKS } from "@/lib/hsk/mark-cap";
import { LESSONS, REVIEW_ID } from "@/lib/teach/product";

export const LESSON_COUNT = LESSONS.lessons.filter((l) => l.kind !== "review").length;
export const PLACEMENT_COUNT = LESSONS.placement.length;
export const PLACEMENT_LEVELS = LESSONS.placementPolicy?.levels.length ?? 0;

export const LESSONS_LINE = `${LESSON_COUNT} HSK 1 lessons with audio${REVIEW_ID ? ", and one review lesson" : ""}`;
export const PLACEMENT_LINE = `A placement test: up to ${PLACEMENT_COUNT} questions, Levels 1 to ${PLACEMENT_LEVELS}`;
export const LANGUAGES_LINE = "Explanations in English, Roman Urdu or Arabic";
export const TALK_LINE = `AI conversation practice: up to ${DAILY_TURNS} messages a day`;
export const MARKS_LINE = `AI marking of writing, speaking and translation: up to ${DAILY_MARKS} answers a day, always an estimate, never an HSK score`;
export const QUALITY_LINE = "AI-written, AI-reviewed";

/** What $15/month gives. */
export const PLAN_LINES = [
  LESSONS_LINE,
  LANGUAGES_LINE,
  TALK_LINE,
  ...(PACK_IN ? ["Listening and reading practice, marked automatically", MARKS_LINE] : []),
  "100% original material, never copied from real HSK papers",
  "Cancel anytime from your account",
];

export const PRICE_SIGNED_IN = "$15/month unlocks every lesson and the AI conversation practice. Cancel anytime.";
const PRACTICE = PACK_IN ? " Listening and reading practice are open to every account." : "";
const PLAN = `The subscription keeps every lesson open and adds AI conversation practice, up to ${DAILY_TURNS} messages a day${PACK_IN ? `, and AI marking, up to ${DAILY_MARKS} answers a day` : ""}.`;
export const COST_SIGNED_IN = `$15/month. Cancel anytime. The placement test is open to every account.${PRACTICE} ${PLAN}`;
export const FREE_48 = `In your free 48 hours you can use all ${LESSON_COUNT} lessons with their audio and the reviews${PACK_IN ? ", with 1 AI-checked writing and 1 AI-checked speaking answer" : ""}.`;
export const COST_SIGNED_OUT = `Try free for 48 hours, no card. Then $15/month. Cancel anytime. The placement test is open to every account.${PRACTICE} ${FREE_48} ${PLAN}`;
