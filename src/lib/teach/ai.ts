// The ONE place the teacher calls the AI, always inside the daily cap (src/teach/engine/cap.ts). No key → null, and the lesson goes on
// without conversation. The prompt is built by the engine from the served lesson; the browser's text is only the learner's message.
import Anthropic from "@anthropic-ai/sdk";
import { getAnthropicClient, recordCost } from "@/lib/ai/anthropic-client";
import { MODELS, PRICING_USD_PER_MTOK } from "@/lib/ai/models";
import { DAILY_TURNS, DAILY_UNITS, UNITS_PER_DOLLAR, ceilingUnits, underCap, utcDay, type Capped } from "@/teach/engine/cap";
import { MAX_TOKENS, REPLY_SCHEMA, buildTalk, readTalk, type TalkReply, type Turn } from "@/teach/engine/talk";
import type { Lesson, UiLang } from "@/teach/engine/types";
import { TEACH } from "./product";
import { capStore } from "./store";

export const TEACHER_MODEL = MODELS.TEACHER;
export const teacherReady = () => { const k = process.env.ANTHROPIC_API_KEY; return !!k && k.length >= 20 && k !== "TODO_FOUNDER_PROVIDES"; };

/** Turns the learner still has today. 0 also when the money left cannot cover one more call. */
export async function turnsLeft(userId: string): Promise<number> {
  const u = await capStore.used(userId, utcDay(Date.now()));
  return u.units >= DAILY_UNITS ? 0 : Math.max(0, DAILY_TURNS - u.turns);
}

export async function talk(userId: string, lesson: Lesson, ui: UiLang, weak: { id: string; label: string }[], turns: Turn[], message: string): Promise<Capped<TalkReply>> {
  const rates = PRICING_USD_PER_MTOK[TEACHER_MODEL], p = buildTalk(TEACH, lesson, ui, weak, turns, message);
  return underCap<TalkReply>(capStore, userId, Date.now(), ceilingUnits(rates, p.bytes, MAX_TOKENS), async () => {
    try {
      // no automatic retry: a retried call could be charged twice for one reservation
      const msg = await getAnthropicClient().messages.create({
        model: TEACHER_MODEL, max_tokens: MAX_TOKENS,
        system: [{ type: "text", text: p.system, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: p.user }],
        output_config: { effort: "low", format: { type: "json_schema", schema: REPLY_SCHEMA } },
      }, { maxRetries: 0, timeout: 45_000 });
      const u = { inputTokens: msg.usage.input_tokens, outputTokens: msg.usage.output_tokens, cacheReadTokens: msg.usage.cache_read_input_tokens ?? 0, cacheWriteTokens: msg.usage.cache_creation_input_tokens ?? 0 };
      const realUnits = ((u.inputTokens * rates.input + u.outputTokens * rates.output + u.cacheReadTokens * rates.cacheRead + u.cacheWriteTokens * rates.cacheWrite5m) / 1_000_000) * UNITS_PER_DOLLAR;
      await recordCost({ userId, feature: "teach.talk", model: TEACHER_MODEL, usage: u, success: true });
      // refusal, a cut answer or a broken shape: the learner is asked to try again; the cost is counted all the same
      const value = msg.stop_reason === "end_turn" ? readTalk(msg.content.map((b) => (b.type === "text" ? b.text : "")).join(""), lesson, weak) : null;
      return { value, realUnits };
    } catch (e) {
      console.error("[teach/talk] AI call failed", e instanceof Error ? e.name : "error");
      await recordCost({ userId, feature: "teach.talk", model: TEACHER_MODEL, usage: { inputTokens: 0, outputTokens: 0 }, success: false, errorMessage: e instanceof Error ? e.name : "error" });
      // an answer with an error status is not charged; a lost connection or a timeout may have been
      return { value: null, realUnits: e instanceof Anthropic.APIError && typeof e.status === "number" ? 0 : null };
    }
  });
}
