"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { UUID, backWith, eurosToCents, intIn, requireAdminAction } from "../guard";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const STATUSES = ["upcoming", "available", "sold_out", "archived"];

export type PackFormState = { error?: string; detail?: string };

function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function refreshShop() {
  revalidatePath("/", "layout");
}

/** Create or update a pack. Everything is checked here again (never trust the browser). */
export async function savePack(_prev: PackFormState, formData: FormData): Promise<PackFormState> {
  const me = await getCurrentUser();
  if (!me?.isAdmin) return { error: "notAdmin" };

  const id = String(formData.get("id") ?? "");
  const text = (name: string, max: number) => String(formData.get(name) ?? "").trim().slice(0, max);

  const nameEn = text("name_en", 80);
  const nameBg = text("name_bg", 80) || nameEn;
  if (!nameEn) return { error: "nameRequired" };

  const slug = slugify(text("slug", 80) || nameEn);
  if (!slug) return { error: "slugInvalid" };

  const price = eurosToCents(formData.get("price"));
  if (price === null || price > 100000) return { error: "priceInvalid" };

  const stockLimit = intIn(formData.get("stock_limit"), 0, 100000);
  const preorderLimit = intIn(formData.get("preorder_limit") || "0", 0, 100000);
  if (stockLimit === null || preorderLimit === null) return { error: "numberInvalid" };
  if (preorderLimit > stockLimit) return { error: "preorderTooHigh" };

  const releaseDate = text("release_date", 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(releaseDate) || isNaN(Date.parse(releaseDate))) return { error: "dateInvalid" };

  const status = text("status", 20);
  if (!STATUSES.includes(status)) return { error: "invalid" };

  const color = text("color", 7);
  const row = {
    slug,
    name_en: nameEn,
    name_bg: nameBg,
    description_en: text("description_en", 2000),
    description_bg: text("description_bg", 2000),
    price_cents: price,
    stock_limit: stockLimit,
    preorder_limit: preorderLimit,
    release_date: releaseDate,
    status,
    color: /^#[0-9a-f]{6}$/i.test(color) ? color : "#3f8a3a",
  };

  const supabase = await createClient();
  const result = id
    ? UUID.test(id)
      ? await supabase.from("packs").update(row).eq("id", id).select("id").maybeSingle()
      : null
    : await supabase.from("packs").insert(row).select("id").single();
  if (!result) return { error: "invalid" };

  const { data, error } = result;
  if (error) {
    console.error("savePack:", error.message);
    if (error.code === "23505") return { error: "slugTaken" };
    if (error.message.includes("stock_not_oversold")) return { error: "stockTooLow" };
    if (error.message.includes("preorders_not_oversold")) return { error: "preorderTooLow" };
    return { error: "generic", detail: error.message };
  }
  if (!data) return { error: "notFound" };

  refreshShop();
  redirect(`/admin/packs/${data.id}?ok=${id ? "packSaved" : "packCreated"}`);
}

/** Delete a pack. Packs that were ever ordered can't be deleted (archive them instead). */
export async function deletePack(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const back = `/admin/packs/${id}`;
  await requireAdminAction(back);
  if (!UUID.test(id)) backWith("/admin/packs", "error", "invalid");

  const supabase = await createClient();
  const { data: images } = await supabase.from("pack_images").select("path").eq("pack_id", id);
  const { data, error } = await supabase.from("packs").delete().eq("id", id).select("id");
  if (error) {
    console.error("deletePack:", error.message);
    const hasOrders = error.code === "23503" || error.message.includes("active orders");
    backWith(back, "error", hasOrders ? "packHasOrders" : error.message);
  }
  if (!data?.length) backWith("/admin/packs", "error", "notFound");

  // Clean up the picture files too.
  if (images?.length) await supabase.storage.from("pack-images").remove(images.map((i) => i.path));
  refreshShop();
  backWith("/admin/packs", "ok", "packDeleted");
}

/** Called after the browser uploaded a picture to Storage: remember it for the pack. */
export async function addPackImage(packId: string, path: string): Promise<{ error?: string }> {
  const me = await getCurrentUser();
  if (!me?.isAdmin) return { error: "notAdmin" };
  if (!UUID.test(packId) || !new RegExp(`^${packId}/[0-9a-f-]{36}\\.(jpg|png|webp)$`).test(path)) {
    return { error: "invalid" };
  }

  const supabase = await createClient();
  const { data: last } = await supabase
    .from("pack_images")
    .select("position")
    .eq("pack_id", packId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase
    .from("pack_images")
    .insert({ pack_id: packId, path, position: (last?.position ?? -1) + 1 });
  if (error) {
    console.error("addPackImage:", error.message);
    return { error: error.message };
  }
  refreshShop();
  return {};
}

export async function deletePackImage(formData: FormData) {
  const packId = String(formData.get("pack_id") ?? "");
  const imageId = String(formData.get("image_id") ?? "");
  const back = `/admin/packs/${packId}`;
  await requireAdminAction(back);
  if (!UUID.test(packId) || !UUID.test(imageId)) backWith("/admin/packs", "error", "invalid");

  const supabase = await createClient();
  const { data } = await supabase.from("pack_images").delete().eq("id", imageId).eq("pack_id", packId).select("path");
  if (data?.[0]) await supabase.storage.from("pack-images").remove([data[0].path]);
  refreshShop();
  backWith(back, "ok", "imageRemoved");
}

/** Make a picture the first one (the one shown in the shop). */
export async function makeMainImage(formData: FormData) {
  const packId = String(formData.get("pack_id") ?? "");
  const imageId = String(formData.get("image_id") ?? "");
  const back = `/admin/packs/${packId}`;
  await requireAdminAction(back);
  if (!UUID.test(packId) || !UUID.test(imageId)) backWith("/admin/packs", "error", "invalid");

  const supabase = await createClient();
  const { data: first } = await supabase
    .from("pack_images")
    .select("position")
    .eq("pack_id", packId)
    .order("position")
    .limit(1)
    .maybeSingle();
  await supabase
    .from("pack_images")
    .update({ position: (first?.position ?? 0) - 1 })
    .eq("id", imageId)
    .eq("pack_id", packId);
  refreshShop();
  backWith(back, "ok", "imageMain");
}
