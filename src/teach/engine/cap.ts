// THE DAILY AI CAP, PER LEARNER · in MONEY, not only in messages. Before every AI call the most that call can cost is RESERVED in one
// atomic database step; when the reservation does not fit in what is left of today, the call is not made. After the call the
// reservation is replaced by the real cost. So a learner can never spend more than DAILY_UNITS in one UTC day, whatever the
// tokenizer does and however many requests arrive at the same moment.
//
// Why the reservation is a true ceiling: a token covers at least one byte of text, so the number of input tokens is at most the
// number of UTF-8 bytes sent, plus the small frame the API adds (FRAME_TOKENS, generous); output (thinking included) cannot pass max_tokens.
//
// Units are the ones the app's AI cost ledger uses: 1 unit = 1/100 cent = $0.0001.
export type Rates = { input: number; output: number; cacheRead: number; cacheWrite5m: number };

export const DAILY_UNITS = 1500; // $0.15 per learner per UTC day
export const DAILY_TURNS = 20;
export const FRAME_TOKENS = 1000;
export const UNITS_PER_DOLLAR = 10_000;

export const bytes = (s: string) => new TextEncoder().encode(s).length;
export const ceilingUnits = (r: Rates, inputBytes: number, maxTokens: number) =>
  Math.ceil((((inputBytes + FRAME_TOKENS) * Math.max(r.input, r.cacheWrite5m) + maxTokens * r.output) / 1_000_000) * UNITS_PER_DOLLAR);

export const utcDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** One daily allowance. `kind` gives it a row of its own beside the conversation's row, so one never uses up the other. */
export type DailyCap = { turns: number; units: number; kind?: string };
export const TALK_CAP: DailyCap = { turns: DAILY_TURNS, units: DAILY_UNITS };
export const capDay = (ms: number, cap: DailyCap) => (cap.kind ? `${utcDay(ms)}#${cap.kind}` : utcDay(ms));

export type Left = { turns: number; units: number };
export interface CapStore {
  /** One atomic step: add 1 turn and `units` to today's row ONLY IF both stay inside the caps. false = refused, nothing changed. */
  reserve(userId: string, day: string, units: number, maxTurns: number, maxUnits: number): Promise<boolean>;
  /** Replace the reservation by what the call really cost; `turn` gives the turn back when the learner received nothing. */
  settle(userId: string, day: string, reserved: number, real: number, giveTurnBack: boolean): Promise<void>;
  used(userId: string, day: string): Promise<Left>;
}

export type Outcome<T> = { value: T | null; realUnits: number | null };
export type Capped<T> = { ok: true; value: T | null; left: number } | { ok: false; reason: "CAP" };

/** Run one AI call under the cap. `call` returns its real cost, or realUnits null when the cost is unknown (a timeout): then the
 *  whole reservation is kept, because the provider may have charged for it. */
export async function underCap<T>(store: CapStore, userId: string, now: number, units: number, call: () => Promise<Outcome<T>>, cap: DailyCap = TALK_CAP): Promise<Capped<T>> {
  const day = capDay(now, cap);
  if (units > cap.units || !(await store.reserve(userId, day, units, cap.turns, cap.units))) return { ok: false, reason: "CAP" };
  let out: Outcome<T> = { value: null, realUnits: null };
  try { out = await call(); } finally {
    const real = out.realUnits === null ? units : Math.min(Math.max(0, Math.ceil(out.realUnits)), units);
    await store.settle(userId, day, units, real, out.value === null && real === 0);
  }
  const u = await store.used(userId, day);
  return { ok: true, value: out.value, left: Math.max(0, cap.turns - u.turns) };
}
