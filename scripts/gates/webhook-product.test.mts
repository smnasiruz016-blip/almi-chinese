// The payment webhook acts only on events of THIS product. All AlmiWorld products share one Stripe account, so a correctly signed
// event of another product, sent here by a routing mistake, must change nothing.
// The real route is called with real signatures (a made-up secret). The database address is dead, so an event the route wants to act
// on ends in a database error, and an ignored one ends in 200 without touching the database.
import { createHmac } from "node:crypto";

process.env.ROUTER_WEBHOOK_SECRET = "gate-only-not-a-real-secret";
process.env.DATABASE_URL_POSTGRES_PRISMA_URL = process.env.DATABASE_URL_POSTGRES_URL_NON_POOLING = "postgresql://gate@127.0.0.1:9/none?connect_timeout=1";
console.error = () => {}; console.log = ((log) => (...a: unknown[]) => (String(a[0]).startsWith("[stripe-webhook") ? undefined : log(...a)))(console.log);

const { POST } = await import("../../src/app/api/webhooks/stripe/route");
const send = async (type: string, object: unknown, sign = true) => {
  const body = JSON.stringify({ id: "evt_gate", type, data: { object } }), t = Math.floor(Date.now() / 1000);
  const v1 = createHmac("sha256", sign ? process.env.ROUTER_WEBHOOK_SECRET! : "wrong").update(`${t}.${body}`).digest("hex");
  try { const r = await POST(new Request("http://gate.invalid/", { method: "POST", body, headers: { "x-almi-router-signature": `t=${t},v1=${v1}` } })); return `${r.status} ${await r.text()}`; }
  catch (e) { return /reach database|P1001|database server/i.test(String(e)) ? "acted" : `error ${String(e).slice(0, 200)}`; }
};
const OWN = { id: "price_1UpyoNQ5pPhPaj6VJKQNtLkK", product: "prod_VriE7OXl3RskGm" }, FOREIGN = { id: "price_other", product: "prod_other" }, LATER = { id: "price_later", product: OWN.product };
const priced = (p: object | null) => ({ items: { data: p ? [{ price: p }] : [] }, lines: { data: p ? [{ price: p }] : [] } });
const base = { id: "x_gate", customer: "cus_gate", subscription: "sub_gate", status: "active", ...priced(OWN) };
const own = { product: "almi-chinese" }, other = { product: "almi-visibility" };
const TYPES = ["checkout.session.completed", "customer.subscription.updated", "customer.subscription.deleted"], INVOICES = ["invoice.payment_failed", "invoice.payment_succeeded"];
const cases: [string, string, Promise<string>][] = [];
const add = (name: string, want: string, r: Promise<string>) => cases.push([name, want, r]);
for (const t of TYPES) { add(`${t}, own tag`, "acted", send(t, { ...base, metadata: own })); add(`${t}, another product`, "ignored", send(t, { ...base, metadata: other })); add(`${t}, no tag`, "ignored", send(t, { ...base, metadata: {} })); }
for (const t of INVOICES) {
  add(`${t}, own tag`, "acted", send(t, { ...base, metadata: {}, parent: { subscription_details: { metadata: own } } }));
  add(`${t}, own tag, older shape`, "acted", send(t, { ...base, subscription_details: { metadata: own } }));
  add(`${t}, another product`, "ignored", send(t, { ...base, metadata: {}, parent: { subscription_details: { metadata: other } } }));
}
const tagOn = (t: string) => (t.startsWith("invoice.") ? { metadata: {}, parent: { subscription_details: { metadata: own } } } : { metadata: own });
for (const t of [...TYPES.slice(1), ...INVOICES]) {
  add(`${t}, own tag, another product's price`, "ignored", send(t, { ...base, ...priced(FOREIGN), ...tagOn(t) }));
  add(`${t}, own tag, no price`, "ignored", send(t, { ...base, ...priced(null), ...tagOn(t) }));
  add(`${t}, own tag, a later price of our product`, "acted", send(t, { ...base, ...priced(LATER), ...tagOn(t) }));
  add(`${t}, own price, another product's tag`, "ignored", send(t, { ...base, metadata: other }));
}
for (const t of INVOICES) add(`${t}, newer invoice line`, "acted", send(t, { ...base, ...tagOn(t), lines: { data: [{ pricing: { price_details: { price: OWN.id, product: OWN.product } } }] } }));
add("own tag, wrong signature", "refused", send(TYPES[0], { ...base, metadata: own }, false));

const fails: string[] = [];
// a checkout session has no price: its subscription is read from Stripe, and this decides before the account is changed
const { isOwnSubscription } = await import("../../src/lib/billing/stripe"), code = (await import("node:fs")).readFileSync("src/app/api/webhooks/stripe/route.ts", "utf8");
if (!isOwnSubscription(priced(OWN)) || !isOwnSubscription(priced(LATER)) || isOwnSubscription(priced(FOREIGN)) || isOwnSubscription(priced(null))) fails.push("a checkout's subscription is not judged by its price or product");
if (!/subscriptions\.retrieve\(subscriptionId\);\s*if \(!isOwnSubscription\(subscription\)\) \{[\s\S]{0,250}?return;\s*\}\s*await syncSubscriptionToUser/.test(code)) fails.push("checkout.session.completed changes an account before the price is checked");
for (const [name, want, r] of cases) {
  const got = await r, is = got === "acted" ? "acted" : /^200 .*"ignored":true/.test(got) ? "ignored" : /^400/.test(got) ? "refused" : got;
  if (is !== want) fails.push(`${name}: ${is}, expected ${want}`);
}
if (fails.length) { console.log(`webhook-product RED (${fails.length} of ${cases.length}):\n  - ${fails.join("\n  - ")}`); process.exit(1); }
console.log(`webhook-product GREEN: ${cases.length} signed events; only those with almi-chinese's tag and its own price or product are acted on`); process.exit(0);
