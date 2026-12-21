// Decides whether this Vercel build runs `prisma migrate deploy`, and against which database.
//
// Why so careful: a preview build that runs `migrate deploy` applies the branch's migrations to whatever database the preview
// has. On this network that has more than once been the PRODUCTION database (RR-399: five repos' previews migrated the shared
// prod DB), because the Neon integration gives Preview and Production the SAME env values unless Neon preview branching is on.
//
// Rules:
//   production → migrates (fails loudly if the database URL is missing: an app with no database cannot save a sign-up);
//   preview    → migrates ONLY when PREVIEW_HAS_OWN_DB_BRANCH below is true, i.e. it was PROVEN from the Vercel/Neon metadata
//                that Preview gets its own Neon branch, not the production database. Until then a preview never migrates;
//   anything else (local, CI) → never migrates.
// No secret is read or printed here: only whether the variables are set.
import { spawnSync } from "node:child_process";

// Owner note 22 Dec 2026: migrations should run on the preview, against the preview's own database branch. That is allowed only
// once the metadata shows that branch exists. See the PR body for the evidence. Do NOT flip this without that proof.
export const PREVIEW_HAS_OWN_DB_BRANCH = false;

const URL_NAMES = ["DATABASE_URL_POSTGRES_PRISMA_URL", "DATABASE_URL_POSTGRES_URL_NON_POOLING"]; // prisma/schema.prisma url + directUrl
const env = process.env.VERCEL_ENV ?? "(not on Vercel)";
const missing = URL_NAMES.filter((n) => !process.env[n]);

if (env === "preview" && !PREVIEW_HAS_OWN_DB_BRANCH) {
  console.log("[migrate] skipped: VERCEL_ENV=preview, and it is not proven that Preview has its own Neon branch.");
  process.exit(0);
}
if (env !== "production" && env !== "preview") {
  console.log(`[migrate] skipped: VERCEL_ENV=${env}. Only Vercel builds migrate.`);
  process.exit(0);
}
if (missing.length) {
  console.error(`[migrate] FAIL: ${env} build without ${missing.join(", ")}. Connect the database in Vercel first.`);
  process.exit(1);
}
console.log(`[migrate] running prisma migrate deploy for VERCEL_ENV=${env}`);
const r = spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", ["--no-install", "prisma", "migrate", "deploy"], { stdio: "inherit", windowsHide: true });
process.exit(r.status ?? 1);
