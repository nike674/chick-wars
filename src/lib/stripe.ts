import "server-only";
import Stripe from "stripe";

// SECRET key: only ever used on the server. Starts with sk_test_ in test mode.
const key = process.env.STRIPE_SECRET_KEY ?? "";

export const hasStripe = Boolean(key);

let client: Stripe | null = null;
export function getStripe(): Stripe {
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  client ??= new Stripe(key);
  return client;
}
