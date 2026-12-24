// COST TABLE of the teacher. EVERY NUMBER IS COMPUTED, NOT MEASURED: no AI call has been made. Run: npx tsx scripts/teach/cost-table.mts
//   --count   exact INPUT token counts from Anthropic's free token-counting endpoint (needs this app's own ANTHROPIC_API_KEY; no answer is
//             generated, nothing is charged). Without it, input tokens are estimated from the real prompt's bytes.
// Prices: https://platform.claude.com/docs/en/about-claude/pricing, read 23 Dec 2026 (USD per million tokens).
import { DAILY_TURNS, DAILY_UNITS, UNITS_PER_DOLLAR, bytes, ceilingUnits, type Rates } from "../../src/teach/engine/cap";
import { MAX_TOKENS, REPLY_SCHEMA, buildTalk, type Turn } from "../../src/teach/engine/talk";
import { TEACH } from "../../src/lib/teach/product";
import { MODELS, PRICING_USD_PER_MTOK } from "../../src/lib/ai/models";
import { fixture } from "./fixtures/fixture";

const MODELS_SHOWN: [string, Rates][] = [
  ["claude-haiku-5-5", { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite5m: 0.125 }],
  [MODELS.TEACHER, PRICING_USD_PER_MTOK[MODELS.TEACHER]],
  ["claude-opus-5-6", { input: 4, output: 20, cacheRead: 0.2, cacheWrite5m: 5 }],
];
// ASSUMPTIONS (ours, on the high side; replace with the ledger's real numbers after the first real conversations)
const BYTES_PER_TOKEN = 2; // Anthropic's page gives about 4 bytes per token for English web text, and 30 % more tokens on newer models
const OUTPUT_TOKENS = 500; // reply, reading, meaning, corrections and thinking at low effort; the hard limit is MAX_TOKENS
const TURNS_PER_LESSON = 10;

const L = fixture().lessons[0], w = L.words[0], g = L.grammar[0]; // the size of a full lesson: 12 words, 2 grammar points
const lesson = { ...L, words: Array.from({ length: 12 }, (_, i) => ({ ...w, id: `zh-a1-01-w${i}` })), grammar: [g, { ...g, id: "zh-a1-01-g2" }] };
const turns: Turn[] = Array.from({ length: 6 }, (_, i) => ({ who: i % 2 ? "teacher" : "learner", text: "测试".repeat(12) }));
const p = buildTalk(TEACH, lesson, "ar", [{ id: "zh-a1-01-w1", label: "测试" }, { id: "zh-a1-01-w2", label: "测试" }], turns, "测试".repeat(12));
let sys = Math.ceil((bytes(p.system) + bytes(JSON.stringify(REPLY_SCHEMA))) / BYTES_PER_TOKEN), usr = Math.ceil(bytes(p.user) / BYTES_PER_TOKEN), how = "ESTIMATED from the prompt's bytes";
if (process.argv.includes("--count")) {
  const { getAnthropicClient } = await import("../../src/lib/ai/anthropic-client"), c = getAnthropicClient();
  const all = (await c.messages.countTokens({ model: MODELS.TEACHER, system: p.system, messages: [{ role: "user", content: p.user }], output_config: { format: { type: "json_schema", schema: REPLY_SCHEMA } } })).input_tokens;
  usr = (await c.messages.countTokens({ model: MODELS.TEACHER, messages: [{ role: "user", content: p.user }] })).input_tokens; sys = all - usr; how = `COUNTED by Anthropic's endpoint for ${MODELS.TEACHER}`;
}
const usd = (n: number) => `$${n < 0.01 ? n.toFixed(5) : n.toFixed(3)}`;
const first = (r: Rates) => (sys * r.cacheWrite5m + usr * r.input + OUTPUT_TOKENS * r.output) / 1e6, later = (r: Rates) => (sys * r.cacheRead + usr * r.input + OUTPUT_TOKENS * r.output) / 1e6;
const run = (r: Rates, n: number) => first(r) + later(r) * (n - 1), capDay = DAILY_UNITS / UNITS_PER_DOLLAR;

console.log("COMPUTED, NOT MEASURED. Prices read 23 Dec 2026.");
console.log(`Input tokens per message: ${sys} fixed + ${usr} new, ${how}. Output: ${OUTPUT_TOKENS} assumed, ${MAX_TOKENS} hard limit.\n`);
console.log("| Computed, not measured | Lesson without AI talk | Lesson with a 10-message AI talk | Learner per day at the cap | Learner per month (31 days at the cap) | Share of $15 |");
console.log("|---|---|---|---|---|---|");
for (const [m, r] of MODELS_SHOWN) { const day = Math.min(run(r, DAILY_TURNS), capDay); console.log(`| ${m}${m === MODELS.TEACHER ? " (built in)" : ""} | $0 | ${usd(run(r, TURNS_PER_LESSON))} | ${usd(day)}${day === capDay ? " (money cap)" : ""} | $${(day * 31).toFixed(2)} | ${((day * 31 / 15) * 100).toFixed(0)}% |`); }
console.log(`| HARD MAXIMUM, any model | $0 | | ${usd(capDay)} | $${(capDay * 31).toFixed(2)} | ${((capDay * 31 / 15) * 100).toFixed(0)}% |`);
console.log(`\nThe hard maximum does not depend on any estimate: the most a call can cost is reserved before it is made (${ceilingUnits(PRICING_USD_PER_MTOK[MODELS.TEACHER], p.bytes, MAX_TOKENS)} units for the message above, 1 unit = $0.0001), and nothing passes ${DAILY_UNITS} units or ${DAILY_TURNS} messages a day.`);
