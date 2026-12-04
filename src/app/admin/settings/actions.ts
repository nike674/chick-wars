"use server";

import { revalidatePath } from "next/cache";
import { UUID, backWith, eurosToCents, requireAdminAction } from "../guard";
import { createClient } from "@/lib/supabase/server";

const BACK = "/admin/settings";

function refresh() {
  revalidatePath("/", "layout");
}

export async function saveSettings(formData: FormData) {
  await requireAdminAction(BACK);
  const fee = eurosToCents(formData.get("boxnow_fee"));
  if (fee === null || fee > 10000) backWith(BACK, "error", "priceInvalid");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("settings")
    .update({ boxnow_fee_cents: fee, shop_open: formData.get("shop_open") === "on" })
    .eq("id", 1)
    .select("id");
  if (error) backWith(BACK, "error", error.message);
  if (!data?.length) backWith(BACK, "error", "notSaved");
  refresh();
  backWith(BACK, "ok", "settingsSaved");
}

function cleanName(formData: FormData) {
  return String(formData.get("name") ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
}

export async function addPickupPerson(formData: FormData) {
  await requireAdminAction(BACK);
  const name = cleanName(formData);
  if (!name) backWith(BACK, "error", "nameRequired");

  const supabase = await createClient();
  const { data: last } = await supabase
    .from("pickup_people")
    .select("position")
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase.from("pickup_people").insert({ name, position: (last?.position ?? 0) + 1 });
  if (error) backWith(BACK, "error", error.message);
  refresh();
  backWith(BACK, "ok", "personAdded");
}

export async function updatePickupPerson(formData: FormData) {
  await requireAdminAction(BACK);
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) backWith(BACK, "error", "invalid");

  const change: { name?: string; active?: boolean } = {};
  const intent = String(formData.get("intent") ?? "rename");
  if (intent === "hide") change.active = false;
  else if (intent === "show") change.active = true;
  else {
    change.name = cleanName(formData);
    if (!change.name) backWith(BACK, "error", "nameRequired");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.from("pickup_people").update(change).eq("id", id).select("id");
  if (error) backWith(BACK, "error", error.message);
  if (!data?.length) backWith(BACK, "error", "notSaved");
  refresh();
  backWith(BACK, "ok", "personSaved");
}

export async function deletePickupPerson(formData: FormData) {
  await requireAdminAction(BACK);
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) backWith(BACK, "error", "invalid");

  const supabase = await createClient();
  const { data, error } = await supabase.from("pickup_people").delete().eq("id", id).select("id");
  if (error) backWith(BACK, "error", error.code === "23503" ? "personHasOrders" : error.message);
  if (!data?.length) backWith(BACK, "error", "notSaved");
  refresh();
  backWith(BACK, "ok", "personDeleted");
}
