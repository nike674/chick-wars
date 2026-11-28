import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./env";

// SECRET key: bypasses Row Level Security. Only used on the server for things
// a customer isn't allowed to do themselves, like marking an order as paid
// after Stripe confirms the payment.
const secretKey = process.env.SUPABASE_SECRET_KEY ?? "";

export const hasAdminKey = Boolean(SUPABASE_URL && secretKey);

export function createAdminClient() {
  if (!hasAdminKey) throw new Error("SUPABASE_SECRET_KEY is not set");
  return createClient(SUPABASE_URL, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
