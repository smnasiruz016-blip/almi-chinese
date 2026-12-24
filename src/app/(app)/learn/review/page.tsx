import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { hasPracticeAccess } from "@/lib/billing/free-access";
import { TARGET_STYLE, clientTarget, wordById } from "@/lib/teach/product";
import { requireTeachUser } from "@/lib/teach/guest";
import { profileOf, today, wordStates } from "@/lib/teach/store";
import { dueWords } from "@/teach/engine/path";
import { Review } from "@/teach/ui/Review";

export const metadata: Metadata = { title: "Review words", robots: { index: false } };

export default async function ReviewPage() {
  const user = await requireTeachUser();
  if (!hasPracticeAccess(user)) redirect("/learn");
  const [p, words] = await Promise.all([profileOf(user.id), wordStates(user.id)]);
  const due = dueWords(words, today()).flatMap((id) => { const w = wordById(id); return w ? [clientTarget(w)] : []; }).slice(0, 20);
  return <Review words={due} ui={p.ui} tc={TARGET_STYLE} home="/learn" />;
}
