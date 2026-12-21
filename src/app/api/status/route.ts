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
  let db: "ok" | "error" = "error";
  let tables: number | null = null;
  let migrationsApplied: number | null = null;
  try {
    // Counts only: never a host, a URL or an error message (public endpoint).
    const t = await prisma.$queryRaw<{ n: bigint }[]>`SELECT count(*)::bigint AS n FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE'`;
    tables = Number(t[0]?.n ?? 0);
    db = "ok";
    const hasMig = await prisma.$queryRaw<{ n: bigint }[]>`SELECT count(*)::bigint AS n FROM information_schema.tables WHERE table_schema = current_schema() AND table_name = '_prisma_migrations'`;
    if (Number(hasMig[0]?.n ?? 0) > 0) {
      const m = await prisma.$queryRaw<{ n: bigint }[]>`SELECT count(*)::bigint AS n FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`;
      migrationsApplied = Number(m[0]?.n ?? 0);
    } else migrationsApplied = 0;
    if (migrationsApplied > 0) approvedReviews = await prisma.review.count({ where: { approved: true } });
  } catch (e) {
    // Public endpoint: only the error CLASS goes out (a Prisma message can name the database host); the full text goes to the log.
    console.error("[status] database check failed", e);
    dbError = e instanceof Error ? e.name : "db error";
  }
  return NextResponse.json(
    { ok: true, product: "almi-chinese", packVersion: BUNDLE.packVersion, itemsActive: BUNDLE.items.length, items, db, tables, migrationsApplied, approvedReviews, dbError },
    { headers: { "Cache-Control": "no-store" } },
  );
}
