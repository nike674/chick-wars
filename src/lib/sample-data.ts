// SAMPLE DATA for Phase 1 only.
// In Phase 2 this is replaced by real data from the Supabase database.
// The shape below matches the database table we will create.

export type PackStatus = "upcoming" | "available" | "sold_out" | "archived";

export type Pack = {
  id: string;
  slug: string;
  name: { en: string; bg: string };
  description: { en: string; bg: string };
  priceCents: number; // price in euro cents (1250 = €12.50)
  stockLimit: number; // how many packs can be sold
  stockSold: number; // how many are already reserved/sold
  preorderLimit: number; // for upcoming packs
  preorderSold: number;
  releaseDate: string; // YYYY-MM-DD
  status: PackStatus;
  color: string; // accent colour for the placeholder pack art
};

export const samplePacks: Pack[] = [
  {
    id: "1",
    slug: "first-hatch",
    name: { en: "First Hatch", bg: "Първо излюпване" },
    description: {
      en: "The very first Chick Wars collection.",
      bg: "Първата колекция на Chick Wars.",
    },
    priceCents: 1000,
    stockLimit: 150,
    stockSold: 150,
    preorderLimit: 0,
    preorderSold: 0,
    releaseDate: "2026-10-01",
    status: "archived",
    color: "#c9a227",
  },
  {
    id: "2",
    slug: "feather-storm",
    name: { en: "Feather Storm", bg: "Перена буря" },
    description: {
      en: "November's collection: wind-powered chicks and stormy rare cards.",
      bg: "Колекцията за ноември: пиленца с вятърни сили и бурни редки карти.",
    },
    priceCents: 1250,
    stockLimit: 200,
    stockSold: 163,
    preorderLimit: 0,
    preorderSold: 0,
    releaseDate: "2026-11-01",
    status: "available",
    color: "#3f8a3a",
  },
  {
    id: "3",
    slug: "frost-coop",
    name: { en: "Frost Coop", bg: "Леден курник" },
    description: {
      en: "December's winter collection with icy chick warriors.",
      bg: "Зимната колекция за декември с ледени пилешки воини.",
    },
    priceCents: 1250,
    stockLimit: 200,
    stockSold: 0,
    preorderLimit: 80,
    preorderSold: 52,
    releaseDate: "2026-12-01",
    status: "upcoming",
    color: "#3b82c4",
  },
  {
    id: "4",
    slug: "golden-egg",
    name: { en: "Golden Egg", bg: "Златното яйце" },
    description: {
      en: "A New Year special collection with golden foil cards.",
      bg: "Специална новогодишна колекция със златни карти.",
    },
    priceCents: 1500,
    stockLimit: 150,
    stockSold: 0,
    preorderLimit: 50,
    preorderSold: 50,
    releaseDate: "2027-01-01",
    status: "upcoming",
    color: "#e07b3c",
  },
];

export function formatPrice(cents: number, locale: "en" | "bg") {
  return new Intl.NumberFormat(locale === "bg" ? "bg-BG" : "en-IE", {
    style: "currency",
    currency: "EUR",
  }).format(cents / 100);
}

export function formatDate(date: string, locale: "en" | "bg") {
  return new Intl.DateTimeFormat(locale === "bg" ? "bg-BG" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(date + "T00:00:00"));
}
