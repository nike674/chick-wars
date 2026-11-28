import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./env";

// SECRET key: bypasses Row Level Security. Only used on the server for things
// a customer isn't allowed to do themselves, like marking an order as paid
// after Stripe confirms the payment.
const secretKey = process.env.SUPABASE_SECRET_KEY ?? "";

export const hasAdminKey = Boolean(SUPABASE_URL && secretKey);

/** What kind of key is configured (for error messages – never shows the key itself). */
export function adminKeyKind() {
  const k = secretKey.trim();
  if (k !== secretKey) return "has spaces/newline around it";
  if (k.startsWith("sb_secret_")) return "Supabase secret key (sb_secret_) ✓";
  if (k.startsWith("sb_publishable_")) return "Supabase PUBLISHABLE key ✗ – needs the secret one";
  if (k.startsWith("eyJ")) return "Supabase legacy JWT key (eyJ…) – must be service_role, not anon";
  if (k.startsWith("sk_live_") || k.startsWith("sk_test_")) return "a STRIPE key ✗ – wrong box";
  return `unknown key type (starts with "${k.slice(0, 3)}…")`;
}

export function createAdminClient() {
  if (!hasAdminKey) throw new Error("SUPABASE_SECRET_KEY is not set");
  return createClient(SUPABASE_URL, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
