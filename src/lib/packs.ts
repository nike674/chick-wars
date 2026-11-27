import "server-only";
import { createClient } from "./supabase/server";
import { SUPABASE_URL, hasSupabase } from "./supabase/env";
import { samplePacks } from "./sample-data";
import type { Pack } from "./types";

type PackRow = {
  id: string;
  slug: string;
  name_en: string;
  name_bg: string;
  description_en: string;
  description_bg: string;
  price_cents: number;
  stock_limit: number;
  stock_reserved: number;
  preorder_limit: number;
  preorder_reserved: number;
  release_date: string;
  status: Pack["status"];
  color: string;
  pack_images: { path: string; position: number }[] | null;
};

export function packImageUrl(path: string) {
  return `${SUPABASE_URL}/storage/v1/object/public/pack-images/${path}`;
}

function toPack(row: PackRow): Pack {
  return {
    id: row.id,
    slug: row.slug,
    name: { en: row.name_en, bg: row.name_bg },
    description: { en: row.description_en, bg: row.description_bg },
    priceCents: row.price_cents,
    stockLimit: row.stock_limit,
    stockReserved: row.stock_reserved,
    preorderLimit: row.preorder_limit,
    preorderReserved: row.preorder_reserved,
    releaseDate: row.release_date,
    status: row.status,
    color: row.color,
    images: (row.pack_images ?? [])
      .sort((a, b) => a.position - b.position)
      .map((img) => packImageUrl(img.path)),
  };
}

/** All packs, newest release first. Falls back to sample data if Supabase isn't set up. */
export async function getPacks(): Promise<Pack[]> {
  if (!hasSupabase) return samplePacks;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("packs")
    .select("*, pack_images(path, position)")
    .order("release_date", { ascending: false });
  if (error) {
    console.error("Could not load packs:", error.message);
    return [];
  }
  return (data as PackRow[]).map(toPack);
}

export async function getPackBySlug(slug: string): Promise<Pack | null> {
  if (!hasSupabase) return samplePacks.find((p) => p.slug === slug) ?? null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("packs")
    .select("*, pack_images(path, position)")
    .eq("slug", slug)
    .maybeSingle();
  return data ? toPack(data as PackRow) : null;
}
