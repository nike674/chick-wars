export type PackStatus = "upcoming" | "available" | "sold_out" | "archived";
export type Role = "customer" | "admin" | "owner";

export type Pack = {
  id: string;
  slug: string;
  name: { en: string; bg: string };
  description: { en: string; bg: string };
  priceCents: number; // price in euro cents (1250 = €12.50)
  stockLimit: number; // total packs that can be sold (pre-orders included)
  stockReserved: number; // packs already ordered
  preorderLimit: number; // how many can be pre-ordered before release
  preorderReserved: number;
  releaseDate: string; // YYYY-MM-DD
  status: PackStatus;
  color: string; // accent colour for the placeholder art
  images: string[]; // public image URLs (empty = placeholder art)
};
