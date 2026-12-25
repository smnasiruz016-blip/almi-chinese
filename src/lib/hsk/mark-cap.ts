// THE DAILY LIMIT OF AI MARKING (writing, speaking typed as text, translation), per learner and UTC day. Same rule, same table and same
// atomic step as the AI conversation (src/teach/engine/cap.ts), in a row of its own: marking never uses up conversation messages.
// Every page that names a limit takes the number from here or from the conversation cap, so a text cannot promise more than the code gives.
import type { DailyCap } from "@/teach/engine/cap";

export const DAILY_MARKS = 10;
/** 900 units = $0.09. A usual answer costs about $0.01; the money limit only stops very long answers earlier. */
export const MARK_CAP: DailyCap = { turns: DAILY_MARKS, units: 900, kind: "mark" };
export const MARK_MAX_TOKENS = 700;
/** The longest HSK 7-9 writing task asks for far less. */
export const MAX_ANSWER_CHARS = 2000;
export const MARKS_USED = `You have used today's AI marking (up to ${DAILY_MARKS} answers a day). It opens again tomorrow (00:00 UTC). Model answers stay open.`;
