import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { LESSONS, TARGET_STYLE } from "@/lib/teach/product";
import { profileOf } from "@/lib/teach/store";
import { Placement } from "@/teach/ui/Placement";

export const metadata: Metadata = { title: "Placement test", robots: { index: false } };

export default async function PlacementPage() {
  const user = await requireUser();
  if (!LESSONS.placement.length) redirect("/learn");
  return <Placement ui={(await profileOf(user.id)).ui} tc={TARGET_STYLE} home="/learn" />;
}
