import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { LEVELS } from "@/lib/hsk/levels";
import { BUNDLE, countFor } from "@/lib/hsk/bundle";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// `product` is an IDENTITY KEY for AlmiMonitor, not a label. Item counts are read from the served bundle, never the database.
export async function GET(): Promise<NextResponse> {
  const items: Record<string, number> = {};
  for (const l of LEVELS)
    for (const s of l.skills) {
      const n = countFor(l.level, s);
      if (n > 0) items[`${l.slug}.${s}`] = n;
    }
  let approvedReviews: number | null = null;
  let dbError: string | null = null;
  try {
    approvedReviews = await prisma.review.count({ where: { approved: true } });
  } catch (e) {
    // Public endpoint: only the error CLASS goes out (a Prisma message can name the database host); the full text goes to the log.
    console.error("[status] database check failed", e);
    dbError = e instanceof Error ? e.name : "db error";
  }
  return NextResponse.json(
    { ok: true, product: "almi-chinese", packVersion: BUNDLE.packVersion, itemsActive: BUNDLE.items.length, items, approvedReviews, dbError },
    { headers: { "Cache-Control": "no-store" } },
  );
}
