# AlmiChinese

AlmiWorld practice for the **HSK 3.0** Chinese proficiency test, as CTI runs it from 13 December 2026: HSK 1 to 6 as separate tests and HSK 7-9 as one paper, with listening, reading, writing, speaking (the separate HSK Speaking Test at levels 3 to 6) and translation (HSK 7-9). Not affiliated with CTI.

## Rules this repo enforces (gates run in every build: `node scripts/gates/run-all.mjs`)
- **Exam facts** come only from `src/lib/hsk/facts.ts`, every one read on chinesetest.cn and linked. A number CTI does not state is not shown. (`hsk-facts-gate`)
- **Learner content** comes only from the verified content pack, imported into `src/data/hsk/bundle.json`. With no pack the bundle is empty and every practice surface says the practice is coming. Pages never state practice counts in their own words. (`hsk-content-gate`)
- **Chinese text**: simplified characters, tone-marked pinyin the learner can show or hide, `lang="zh-CN"` on every Chinese string, a system CJK font stack, stroke-order practice from hanzi-writer. (`hsk-text-gate`)
- **Account and price** as the newest AlmiWorld forks: $15/month; free 48 hours from sign-up, no card; a signed-in learner never sees a trial offer or "Log in". (`rr495-signed-in-offer`, `rr454-header`, `offer-48h`)
- No old-HSK (2.0) claim as current, no ancestor-product word. (`fork-hygiene`)
- Every gate has a `--red` run that plants faults and must catch them all.

## Content pipeline
1. `npx tsx scripts/pack/import-pack.mts` (pack folder: `_handoffs/factory/AlmiChinese/pack2026`, format in its README).
2. `python scripts/audio/render-edge.py` (free Edge zh-CN voices, one render per sentence).
3. `python scripts/audio/ear-check.py` (faster-whisper offline, every sentence).
4. `npx tsx scripts/pack/blind-export.mts`, then an independent blind re-solve into `scripts/pack/blind-resolve.json`.
5. Import again; `npx tsx scripts/gates/hsk-content-gate.mts` must be GREEN.

## The language teacher (`/learn`)
Placement test, lesson path, explanations in English, Roman Urdu or Arabic, exercises, speaking, AI conversation, review of weak words.
- **`src/teach` is one engine for every AlmiWorld language app.** It names no language and imports nothing from the product; copy the folder unchanged. A product adds `src/lib/teach/product.ts` (language, voices, text rules), `store.ts`, `ai.ts`, the API route, the `/learn` pages, the four `Teach…` tables and its lesson bundle.
- **Lessons** come only from the pack: `npx tsx scripts/teach/import-lessons.mts` (steps in the file, format in the pack README, part 2). The full HSK 1 pack is in: Units 1 to 15 and the review lesson. **More lessons need no code change**: `scripts/teach/unit4.test.mts` proves it in every build with a dummy Unit 4 that is never content.
- **AI-written, AI-reviewed.** That is what the page says. No teacher and no native speaker has checked the lessons, and a gate refuses any screen or lesson that claims it.
- **Placement**: HSK 1, 2 and 3, five questions each; 4 of 5 passes a level; it stops at the first level not passed. Every message comes from the pack. No HSK level is ever turned into a CEFR level: there is no official table. The code `A1` in a lesson is only the file's label; the learner reads "Level 1".
- **Word check** (`scripts/teach/words.ts`): every Chinese text is made only of the official list of its level, declared names and declared grammar forms.
- **Preview guest** (`src/lib/teach/guest.ts`): a Vercel preview shares the production database and never migrates it, so on a preview the teacher can be tried without an account. Progress stays in a cookie; no database, no AI. The guest does not exist in production (gate).
- `scripts/teach/fixtures` is test material and may never be served.
- **Money**: lessons and audio cost nothing per learner. AI conversation is for paid accounts, inside a daily cap per learner (`src/teach/engine/cap.ts`: $0.15 and 20 messages per UTC day), reserved in the database BEFORE each call. If the database does not answer, no call is made. `npx tsx scripts/teach/cost-table.mts` prints the computed costs; `--count` uses the free token-counting endpoint once this app has its key.
- **Proofs**: `scripts/gates/teach-gate.mts` (every build, with `--red`); `scripts/teach/cap-db-proof.mts` (the cap on a local Postgres).

## Build
`npm run build` runs the gates, `prisma generate`, then `prisma migrate deploy` **only when `VERCEL_ENV=production`** (`scripts/build/migrate-if-production.mjs`; a preview never migrates), then `next build`. Do not run `npm run build` locally.
