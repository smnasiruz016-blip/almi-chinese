// PROOF OF THE DAILY CAP ON A REAL POSTGRES (local only). The gate proves the rule with a stand-in; this proves the SQL in
// src/lib/teach/store.ts: 200 requests at the same moment from one learner, on the real table, must stay inside the cap.
// It refuses any database that is not on this computer. Run: DATABASE_URL_POSTGRES_PRISMA_URL=postgresql://…@127.0.0.1:… npx tsx scripts/teach/cap-db-proof.mts
const url = process.env.DATABASE_URL_POSTGRES_PRISMA_URL ?? "";
if (!/@(127\.0\.0\.1|localhost):/.test(url)) { console.error("refused: not a local database"); process.exit(2); }
const { prisma } = await import("../../src/lib/prisma");
const { capStore, recordExercise, wordStates, lessonStates } = await import("../../src/lib/teach/store");
const { DAILY_TURNS, DAILY_UNITS, underCap, utcDay } = await import("../../src/teach/engine/cap");
const { DAILY_MARKS, MARK_CAP } = await import("../../src/lib/hsk/mark-cap");
const { fixture } = await import("./fixtures/fixture");

const user = await prisma.user.create({ data: { email: `cap-proof-${Date.now()}@example.invalid`, passwordHash: "x" } }), now = Date.now(), day = utcDay(now);
const burst = async (units: number, n: number) => { await prisma.teachAiDay.deleteMany({ where: { userId: user.id } }); let calls = 0; const r = await Promise.all(Array.from({ length: n }, () => underCap(capStore, user.id, now, units, async () => { calls++; return { value: "ok", realUnits: null }; }))); return { calls, refused: r.filter((x) => !x.ok).length, ...(await capStore.used(user.id, day)) }; };
const money = await burst(400, 200), turns = await burst(1, 200);
console.log("money cap", money, "message cap", turns);
const okMoney = money.calls === Math.floor(DAILY_UNITS / 400) && money.units <= DAILY_UNITS && money.calls + money.refused === 200, okTurns = turns.calls === DAILY_TURNS && turns.turns === DAILY_TURNS;
// AI marking has its own row: 200 answers at one moment, and the conversation's messages of the same day stay as they were
let marks = 0; await Promise.all(Array.from({ length: 200 }, () => underCap(capStore, user.id, now, 5, async () => { marks++; return { value: "ok", realUnits: 5 }; }, MARK_CAP)));
const talkRow = await capStore.used(user.id, day), okMarks = marks === DAILY_MARKS && talkRow.turns === DAILY_TURNS;
console.log("marking", { marks, limit: DAILY_MARKS }, "conversation row", talkRow);
// six answers of one lesson sent at the same moment: all kept, the lesson done once, its words in the review
const L = fixture().lessons[0]; await Promise.all(L.exercises.map((e) => recordExercise(user.id, L, e.id, true)));
const ls = await lessonStates(user.id), ws = await wordStates(user.id), okLesson = ls.length === 1 && ls[0].done && ls[0].right === 6 && ws.length === 5;
console.log("lesson", ls, "words", ws.length);
await prisma.user.delete({ where: { id: user.id } });
const left = (await prisma.teachWord.count({ where: { userId: user.id } })) + (await prisma.teachAiDay.count({ where: { userId: user.id } }));
await prisma.$disconnect();
const ok = okMoney && okTurns && okMarks && okLesson && left === 0;
console.log(ok ? "CAP ON POSTGRES: PASS" : `CAP ON POSTGRES: FAIL ${JSON.stringify({ okMoney, okTurns, okMarks, okLesson, left })}`);
process.exit(ok ? 0 : 1);
