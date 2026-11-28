import type { Metadata } from "next";
import PackCard from "@/components/PackCard";
import { getT } from "@/i18n/server";
import { getPacks } from "@/lib/packs";
import { getSettings } from "@/lib/settings";
import { displayStatus } from "@/lib/stock";

export const metadata: Metadata = { title: "Shop" };

export default async function ShopPage() {
  const [{ t, locale }, packs, settings] = await Promise.all([getT(), getPacks(), getSettings()]);

  const newestFirst = [...packs].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  const soonestFirst = [...newestFirst].reverse();
  const groups = [
    { key: "available", title: t.shop.onSale, packs: newestFirst.filter((p) => displayStatus(p) === "available") },
    // All upcoming packs stay together (a full one just shows a "Sold out" badge).
    { key: "upcoming", title: t.shop.preorders, packs: soonestFirst.filter((p) => p.status === "upcoming") },
    {
      key: "sold_out",
      title: t.shop.soldOut,
      packs: newestFirst.filter((p) => p.status !== "upcoming" && displayStatus(p) === "sold_out"),
    },
    { key: "archived", title: t.shop.past, packs: newestFirst.filter((p) => p.status === "archived") },
  ].filter((g) => g.packs.length > 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <h1 className="text-3xl font-black sm:text-4xl">{t.shop.title}</h1>
      <p className="mt-2 max-w-2xl text-lg text-muted">{t.shop.intro}</p>

      {!settings.shopOpen && (
        <p role="status" className="mt-6 rounded-2xl border border-line bg-yellow-soft px-5 py-4 font-bold">
          {t.shop.closed}
        </p>
      )}

      {groups.length === 0 && <p className="mt-10 text-muted">{t.shop.empty}</p>}

      {groups.map((group) => (
        <section key={group.key} aria-labelledby={`g-${group.key}`} className="mt-10">
          <h2 id={`g-${group.key}`} className="mb-4 text-2xl font-black">
            {group.title}
          </h2>
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {group.packs.map((pack) => (
              <PackCard key={pack.id} pack={pack} t={t} locale={locale} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
