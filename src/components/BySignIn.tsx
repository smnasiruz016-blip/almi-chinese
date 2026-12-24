"use client";

// RR-495 · the home page is static, so it showed "Try free for 48 hours" to every visitor — also to a signed-in learner
// whose 48 hours had started or ended, or who already pays. useSignedIn (shared with the header) asks /api/me once.
import type { ReactNode } from "react";
import { useSignedIn } from "./useSignedIn";

export function BySignIn({ signedOut, signedIn }: { signedOut: ReactNode; signedIn: ReactNode }) {
  return <>{useSignedIn() ? signedIn : signedOut}</>;
}
