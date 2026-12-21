"use client";

// RR-485 · the small link beside the home page's button. It used to say "Already have an account? Log in →" to a learner
// who was already signed in. The home page is static, so the browser asks /api/me (useSignedIn, shared with the header).
import Link from "next/link";
import { useSignedIn } from "./useSignedIn";

export function HeroAccountLink() {
  const signedIn = useSignedIn();
  return signedIn ? (
    <Link href="/practice" className="text-sm font-medium text-almi-coral hover:underline">Go to your practice →</Link>
  ) : (
    <Link href="/login" className="text-sm font-medium text-almi-coral hover:underline">Already have an account? Log in →</Link>
  );
}
