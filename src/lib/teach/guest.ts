// THE PREVIEW GUEST. A Vercel PREVIEW of this app shares the production database and never migrates it, so nobody can sign in there and
// the teacher could not be tried before launch. On a preview, and only there, a visitor who is not signed in gets a guest learner whose
// progress is kept in one cookie of their own browser: no database read, no database write, no AI (a guest is not a paying learner).
// In production and in local development VERCEL_ENV is never "preview", so the guest does not exist: teachUser() is the normal sign-in.
import type { User } from "@prisma/client";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { deflateSync, inflateSync } from "node:zlib";
import { getCurrentUser } from "@/lib/auth";
import { answered, newWord } from "@/teach/engine/review";
import type { Lesson, WordState } from "@/teach/engine/types";

const GUEST_ID = "preview-guest", COOKIE = "teach_preview_guest";
export const guestsAllowed = () => process.env.VERCEL_ENV === "preview";
export const isGuest = (userId: string) => userId === GUEST_ID && guestsAllowed();

/** The signed-in learner; on a preview without a sign-in, the guest; otherwise null. */
export async function teachUser(): Promise<User | null> {
  const user = await getCurrentUser();
  if (user || !guestsAllowed()) return user;
  const now = new Date();
  return { id: GUEST_ID, email: "preview-guest@example.invalid", createdAt: now, updatedAt: now, emailVerified: now, name: null, subscriptionStatus: null, stripeSubscriptionId: null, compProUntil: null } as unknown as User;
}
export async function requireTeachUser(): Promise<User> {
  return (await teachUser()) ?? redirect("/login");
}

type Saved = { p?: { uiLang?: string; startLevel?: string }; w: Record<string, [box: number, dueDay: number, misses: number]>; l: Record<string, Record<string, 0 | 1>> };
async function read(): Promise<Saved> {
  try {
    const c = (await cookies()).get(COOKIE)?.value;
    if (c) return JSON.parse(inflateSync(Buffer.from(c, "base64url"), { maxOutputLength: 100_000 }).toString("utf8")) as Saved;
  } catch { /* a broken cookie is an empty record */ }
  return { w: {}, l: {} };
}
async function write(s: Saved) {
  (await cookies()).set(COOKIE, deflateSync(JSON.stringify(s)).toString("base64url"), { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 86_400 });
}
const word = (id: string, [box, dueDay, misses]: Saved["w"][string]): WordState => ({ id, box, dueDay, misses });

/** The saved lessons as the database side gives them. The empty key is only the "lesson finished" mark: it is never an answer. */
export const lessonRows = (l: Saved["l"]) => Object.entries(l).map(([lessonId, saved]) => { const { "": mark, ...answers } = saved; return { lessonId, answers, done: mark !== undefined }; });

/** The same rules as the database side in store.ts. */
export const guest = {
  profile: async () => { const { p } = await read(); return { uiLang: p?.uiLang ?? "en", startLevel: p?.startLevel ?? null }; },
  async saveProfile(data: { uiLang?: string; startLevel?: string }) { const s = await read(); s.p = { ...s.p, ...(data.uiLang ? { uiLang: data.uiLang } : {}), ...(data.startLevel ? { startLevel: data.startLevel } : {}) }; await write(s); },
  words: async () => Object.entries((await read()).w).map(([id, v]) => word(id, v)),
  lessons: async () => lessonRows((await read()).l),
  async results(rs: { id: string; right: boolean }[], today: number) {
    const s = await read();
    for (const { id, right } of rs) { if (!s.w[id] && right) continue; const n = answered(s.w[id] ? word(id, s.w[id]) : newWord(id, today), right, today); s.w[id] = [n.box, n.dueDay, n.misses]; }
    await write(s);
  },
  async exercise(lesson: Lesson, exerciseId: string, right: boolean, today: number) {
    const s = await read(), a = (s.l[lesson.id] ??= {}); a[exerciseId] = right ? 1 : 0;
    const got = lesson.exercises.filter((e) => e.id in a), done = got.length === lesson.exercises.length;
    if (done && !("" in a)) { a[""] = 1; for (const w of lesson.words) if (!s.w[w.id]) { const n = newWord(w.id, today); s.w[w.id] = [n.box, n.dueDay, n.misses]; } }
    await write(s);
    return { done, right: got.filter((e) => a[e.id]).length, total: lesson.exercises.length };
  },
};
