// Runs `prisma migrate deploy` ONLY in a Vercel PRODUCTION build. A preview build never migrates any database.
//
// Why: a preview build that runs `migrate deploy` applies the branch's migrations to whatever DATABASE_URL the preview has — on
// this network that has more than once been the PRODUCTION database (RR-399: five repos' previews migrated the shared prod DB).
// On 21 Dec 2026 the almi-chinese Vercel project had NO environment variables at all (no DATABASE_URL for any target), so a
// preview could not migrate anything anyway; this script keeps it that way once the owner adds them.
//
// Production without DATABASE_URL fails loudly (an app with no database cannot save a sign-up).
// No secret is read or printed here: only whether the variable is set.
import { spawnSync } from "node:child_process";

const env = process.env.VERCEL_ENV ?? "(not on Vercel)";
if (env !== "production") {
  console.log(`[migrate] skipped: VERCEL_ENV=${env}. Only a production build migrates.`);
  process.exit(0);
}
if (!process.env.DATABASE_URL) {
  console.error("[migrate] FAIL: production build without DATABASE_URL. Add the database env vars in Vercel first.");
  process.exit(1);
}
const r = spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", ["--no-install", "prisma", "migrate", "deploy"], { stdio: "inherit", windowsHide: true });
process.exit(r.status ?? 1);
