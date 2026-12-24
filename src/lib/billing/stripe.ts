import Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { priceIdToPlanLabel } from "@/lib/billing/plans";
import { SITE_URL } from "@/lib/site";

// ⚠️ metadata.product IS THE ROUTING KEY, NOT A LABEL.
// The central billing router (almi-billing-router) routes checkout.session.completed
// on session.metadata.product, because that event carries no price line-items inline.
// Forks once shipped the ANCESTOR's tag here, which routes real payments to another product's webhook: Stripe accepts any
// string and nothing fails. It must equal the tag the owner registers for THIS product in almi-billing-router.
const ROUTER_PRODUCT_TAG = "almi-chinese";

// AlmiChinese's own product and its USD 15/month price in the shared Stripe account (made by the owner, 23 Dec 2026). Not secrets.
export const OWN_PRODUCT_ID = "prod_VriE7OXl3RskGm";
export const OWN_PRICE_ID = "price_1UpyoNQ5pPhPaj6VJKQNtLkK";

type PriceRef = { id?: string; product?: string | { id: string } | null } | null;
/** The product is accepted beside the price, so a later price of AlmiChinese works without a code change. */
const isOwnPrice = (p: PriceRef | undefined) => !!p && (p.id === OWN_PRICE_ID || (typeof p.product === "string" ? p.product : p.product?.id) === OWN_PRODUCT_ID);
export const isOwnSubscription = (s: { items?: { data?: { price?: PriceRef }[] } }) => !!s.items?.data?.some((i) => isOwnPrice(i.price));
type InvoiceLine = { price?: PriceRef; plan?: PriceRef; pricing?: { price_details?: { price?: string; product?: string } | null } | null };
const isOwnLine = (l: InvoiceLine) => isOwnPrice(l.price) || isOwnPrice(l.plan) || isOwnPrice({ id: l.pricing?.price_details?.price, product: l.pricing?.price_details?.product });

/** Is this event ours? All products share one Stripe account. It must carry our tag, where the router reads it (on the session or
 *  subscription, or on an invoice's subscription), AND, for a subscription or an invoice, our price or product. A checkout session carries
 *  no price: the webhook reads its subscription and checks that (isOwnSubscription) before it changes an account. */
export function isOwnEvent(event: Stripe.Event): boolean {
  const o = event.data.object as unknown as { items?: { data?: { price?: PriceRef }[] }; lines?: { data?: InvoiceLine[] } };
  if (event.type.startsWith("customer.subscription.") && !isOwnSubscription(o)) return false;
  if (event.type.startsWith("invoice.") && !o.lines?.data?.some(isOwnLine)) return false;
  return hasOwnTag(event);
}
function hasOwnTag(event: Stripe.Event): boolean {
  type Meta = { metadata?: Record<string, string> | null } | null;
  const o = event.data.object as unknown as { metadata?: Record<string, string> | null; subscription_details?: Meta; parent?: { subscription_details?: Meta } | null };
  return (o.metadata?.product ?? o.parent?.subscription_details?.metadata?.product ?? o.subscription_details?.metadata?.product) === ROUTER_PRODUCT_TAG;
}

// RR-397: new checkouts get NO card trial (the free 48 hours start at sign-up, with no card: ./taste.ts); running trials keep Stripe's own end date
import { trialForNewCheckout } from "./offer";

let cachedClient: Stripe | null = null;

export function getStripeClient(): Stripe {
  if (cachedClient) return cachedClient;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || key.length < 20 || key === "TODO_FOUNDER_PROVIDES") {
    throw new Error("STRIPE_SECRET_KEY is missing or invalid");
  }
  // Don't override apiVersion — the SDK pins its own. Pinning a different
  // version against the SDK's type defs causes type errors when the SDK upgrades.
  cachedClient = new Stripe(key, { typescript: true });
  return cachedClient;
}

function getPublicBaseUrl(): string {
  return (
    SITE_URL
  );
}

/**
 * Lazily creates a Stripe customer for the user on first checkout.
 * Subsequent checkouts reuse the same customer record so Stripe dashboards
 * and the Customer Portal stay coherent.
 */
export async function getOrCreateStripeCustomer(input: {
  userId: string;
  email: string;
  name: string | null;
}): Promise<string> {
  const existing = await prisma.user.findUnique({
    where: { id: input.userId },
    select: { stripeCustomerId: true },
  });
  if (existing?.stripeCustomerId) return existing.stripeCustomerId;

  const stripe = getStripeClient();
  const customer = await stripe.customers.create({
    email: input.email,
    name: input.name ?? undefined,
    metadata: { userId: input.userId, product: ROUTER_PRODUCT_TAG },
  });

  await prisma.user.update({
    where: { id: input.userId },
    data: { stripeCustomerId: customer.id },
  });

  return customer.id;
}

export async function createCheckoutSession(input: {
  userId: string;
  email: string;
  name: string | null;
  priceId: string;
}): Promise<{ url: string }> {
  const planLabel = priceIdToPlanLabel(input.priceId);
  if (!planLabel) {
    // Caller should have validated; defense in depth.
    throw new Error("Unsupported priceId");
  }

  const customerId = await getOrCreateStripeCustomer({
    userId: input.userId,
    email: input.email,
    name: input.name,
  });

  const baseUrl = getPublicBaseUrl();
  const stripe = getStripeClient();
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    line_items: [{ price: input.priceId, quantity: 1 }],
    subscription_data: {
      ...trialForNewCheckout(), // RR-397: Stripe is told nothing about a trial; $15 is charged at checkout, then monthly
      metadata: { userId: input.userId, plan: planLabel, product: ROUTER_PRODUCT_TAG },
    },
    metadata: { userId: input.userId, plan: planLabel, product: ROUTER_PRODUCT_TAG },
    allow_promotion_codes: true,
    success_url: `${baseUrl}/account?upgraded=true`,
    cancel_url: `${baseUrl}/pricing?cancelled=true`,
  });

  if (!session.url) {
    throw new Error("Stripe did not return a Checkout URL");
  }

  return { url: session.url };
}

export async function createCustomerPortalSession(
  stripeCustomerId: string,
): Promise<{ url: string }> {
  const stripe = getStripeClient();
  const baseUrl = getPublicBaseUrl();
  const session = await stripe.billingPortal.sessions.create({
    customer: stripeCustomerId,
    return_url: `${baseUrl}/account`,
  });
  return { url: session.url };
}
