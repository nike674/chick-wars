import "server-only";
import { createClient } from "./supabase/server";
import { hasSupabase } from "./supabase/env";

export type ShopSettings = { boxnowFeeCents: number; shopOpen: boolean };

export async function getSettings(): Promise<ShopSettings> {
  if (!hasSupabase) return { boxnowFeeCents: 300, shopOpen: true };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("settings")
    .select("boxnow_fee_cents, shop_open")
    .eq("id", 1)
    .maybeSingle();
  if (error) console.error("Could not load settings:", error.message);
  return {
    boxnowFeeCents: data?.boxnow_fee_cents ?? 0,
    shopOpen: data?.shop_open ?? true,
  };
}
