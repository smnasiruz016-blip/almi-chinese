// AlmiChinese — the single source of truth for this product's own identity.
//
// WHY THIS FILE EXISTS. Forks of the AlmiWorld base once hardcoded the ANCESTOR's domain as a fallback:
//     process.env.NEXT_PUBLIC_APP_URL ?? "https://<ancestor>.almiworld.com"
// In production the env var is set, so it looked correct; the moment it was missing the product silently emitted another
// product's URLs in canonicals, sitemaps, password-reset links and Stripe return URLs. Nothing threw.
//
// So: ONE export, no cross-product fallback ever. A Vercel PREVIEW may use its own deployment address (VERCEL_URL, set by Vercel
// for that deployment only), because a preview is CI and is never indexed (IS_LIVE below is off). Production without
// NEXT_PUBLIC_APP_URL fails the build loudly.

function resolveSiteUrl(): string {
  const fromEnv = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  const vercelEnv = process.env.VERCEL_ENV;
  const ownDeployment = process.env.VERCEL_URL?.trim();
  if (vercelEnv && vercelEnv !== "production" && ownDeployment) return `https://${ownDeployment.replace(/\/$/, "")}`;
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "NEXT_PUBLIC_APP_URL is not set. Refusing to guess a domain: a wrong guess " +
        "silently emits another product's URLs in canonicals, sitemaps and emails.",
    );
  }
  return "http://localhost:3000";
}

export const SITE_URL = resolveSiteUrl();

/** This product's own domain, for display. */
export const SITE_HOST = SITE_URL.replace(/^https?:\/\//, "");

// ── Launch gate ──
// Indexing is OPT-IN: default noindex, and only NEXT_PUBLIC_SITE_LIVE === "true" turns it on. Forgetting the flag is the safe
// outcome. ⚠️ NEXT_PUBLIC_* is INLINED AT BUILD TIME: flipping it in Vercel needs a REDEPLOY, and it must be exactly "true".
export const IS_LIVE = process.env.NEXT_PUBLIC_SITE_LIVE === "true";

export const ROBOTS_META = IS_LIVE
  ? { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" as const } }
  : { index: false, follow: false, googleBot: { index: false, follow: false } };
