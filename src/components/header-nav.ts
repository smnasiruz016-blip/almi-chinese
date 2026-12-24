// RR-454 (RR-452 pattern) · the header's own links, by sign-in state (shared by HeaderAuthNav and HeaderMobileMenu). Same pattern as AlmiSwedish RR-444.
export const SIGNED_OUT_NAV = [
  { label: "Practice", href: "/practice" },
  { label: "Log in", href: "/login" },
] as const;

export const SIGNED_IN_NAV = [
  { label: "Practice", href: "/practice" },
  { label: "Account", href: "/account" },
] as const;

export const navFor = (signedIn: boolean) => (signedIn ? SIGNED_IN_NAV : SIGNED_OUT_NAV);

// Primary CTA (signed out only) → create an account and start practising.
export const GET_STARTED_HREF = "/signup";
export const GET_STARTED_LABEL = "Start practising free";
