import type { Pack } from "./types";

/** Largest quantity allowed in one order line (matches the database rule). */
export const MAX_PER_ORDER = 50;

/**
 * How many more of this pack can be ordered right now.
 *  - Available pack: what's left of the stock limit.
 *  - Upcoming pack: what's left of the pre-order limit (and the stock limit).
 *  - Sold out / past collection: 0.
 * The database checks this again when the order is placed.
 */
export function orderableLeft(pack: Pack): number {
  const stockLeft = Math.max(0, pack.stockLimit - pack.stockReserved);
  if (pack.status === "available") return stockLeft;
  if (pack.status === "upcoming") {
    return Math.max(0, Math.min(stockLeft, pack.preorderLimit - pack.preorderReserved));
  }
  return 0;
}

/** The badge customers see: a pack with nothing left to order shows as sold out. */
export function displayStatus(pack: Pack): Pack["status"] {
  if ((pack.status === "available" || pack.status === "upcoming") && orderableLeft(pack) === 0) return "sold_out";
  return pack.status;
}

export function isPreorder(pack: Pack) {
  return pack.status === "upcoming";
}
