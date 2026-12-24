import type { MetadataRoute } from "next";
import { LEVELS } from "@/lib/hsk/levels";
import { SITE_URL as SITE } from "@/lib/site";

const LASTMOD = "2026-12-21";

// One shard. Only real pages: home, pricing, the HSK 3.0 overview and one page per level (all from CTI facts).
const TOTAL_SHARDS = 1;

export async function generateSitemaps(): Promise<{ id: number }[]> {
  return Array.from({ length: TOTAL_SHARDS }, (_, id) => ({ id }));
}

function entry(path: string, priority = 0.5): MetadataRoute.Sitemap[number] {
  return { url: `${SITE}${path}`, lastModified: LASTMOD, changeFrequency: "monthly", priority };
}

// Next 16: `id` arrives as a Promise<string>; it must be awaited.
export default async function sitemap({ id }: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  void (await id);
  const core = ["", "/pricing", "/signup", "/login", "/hsk-3-0"].map((p) => entry(p, p === "" ? 1 : 0.7));
  return [...core, ...LEVELS.map((l) => entry(`/hsk-3-0/${l.slug}`, 0.8))];
}
