"use server";

import { getPacks } from "@/lib/packs";
import { getSettings } from "@/lib/settings";
import { orderableLeft } from "@/lib/stock";
import type { Pack } from "@/lib/types";

export type CartPack = Pick<Pack, "id" | "slug" | "name" | "priceCents" | "status" | "color" | "releaseDate"> & {
  image: string | null;
  left: number;
};

/** Current price and stock for the packs in a cart (never trust the browser's copy). */
export async function getCartPacks(ids: string[]): Promise<{ packs: CartPack[]; shopOpen: boolean }> {
  const wanted = new Set(ids.slice(0, 100));
  const [packs, settings] = await Promise.all([getPacks(), getSettings()]);
  return {
    shopOpen: settings.shopOpen,
    packs: packs
      .filter((p) => wanted.has(p.id))
      .map((p) => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        priceCents: p.priceCents,
        status: p.status,
        color: p.color,
        releaseDate: p.releaseDate,
        image: p.images[0] ?? null,
        left: orderableLeft(p),
      })),
  };
}
