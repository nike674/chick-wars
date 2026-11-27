import Link from "next/link";
import Logo from "@/components/Logo";
import StockBar from "@/components/StockBar";
import StatusBadge from "@/components/StatusBadge";
import { getT } from "@/i18n/server";
import PackImage from "@/components/PackImage";
import { getPacks } from "@/lib/packs";
import { formatPrice, formatDate } from "@/lib/format";

export default async function HomePage() {
  const { t, locale } = await getT();

  const packs = await getPacks();
  // "This month": the newest pack that is on sale (or the newest sold-out one).
  const current =
    packs.find((p) => p.status === "available") ?? packs.find((p) => p.status === "sold_out");
  const upcoming = packs
    .filter((p) => p.status === "upcoming")
    .sort((a, b) => a.releaseDate.localeCompare(b.releaseDate));

  return (
    <div className="mx-auto max-w-6xl px-4">
      {/* ---------- Hero ---------- */}
      <section className="flex flex-col items-center py-10 text-center sm:py-14">
        <Logo className="w-64 max-w-full sm:w-80" />
        <p className="mt-6 max-w-xl text-lg text-muted sm:text-xl">{t.home.tagline}</p>
        <Link
          href="/shop"
          className="mt-6 rounded-full bg-green px-7 py-3 text-lg font-extrabold text-on-green shadow-sm transition hover:bg-green-hover"
        >
          {t.home.shopNow}
        </Link>
      </section>

      {/* ---------- Current collection ---------- */}
      {current && (
        <section aria-labelledby="current-title" className="mb-16">
          <h2 id="current-title" className="mb-4 text-2xl font-black sm:text-3xl">
            {t.home.thisMonth}
          </h2>
          <div className="grid gap-6 overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-sm sm:p-8 md:grid-cols-[minmax(0,300px)_1fr] md:items-center">
            <div className="mx-auto w-full max-w-[260px] rounded-2xl bg-yellow-soft p-4">
              <PackImage pack={current} locale={locale} sizes="260px" priority />
            </div>
            <div>
              <StatusBadge status={current.status} label={t.status[current.status]} />
              <h3 className="mt-3 text-3xl font-black sm:text-4xl">{current.name[locale]}</h3>
              <p className="mt-2 text-lg text-muted">{current.description[locale]}</p>
              <p className="mt-4 text-3xl font-black text-green-text">{formatPrice(current.priceCents, locale)}</p>
              <div className="mt-5 max-w-md">
                <StockBar
                  left={Math.max(0, current.stockLimit - current.stockReserved)}
                  total={current.stockLimit}
                  label={t.home.left}
                />
              </div>
              <Link
                href={`/shop/${current.slug}`}
                className="mt-6 inline-block rounded-full bg-green px-6 py-3 font-extrabold text-on-green transition hover:bg-green-hover"
              >
                {t.home.viewPack}
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* ---------- Upcoming ---------- */}
      <section aria-labelledby="upcoming-title" className="mb-16">
        <h2 id="upcoming-title" className="text-2xl font-black sm:text-3xl">
          {t.home.upcoming}
        </h2>
        <p className="mb-5 mt-1 text-muted">{t.home.upcomingIntro}</p>
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {upcoming.length === 0 && <li className="text-muted">—</li>}
          {upcoming.map((pack) => {
            const left = Math.min(
              pack.preorderLimit - pack.preorderReserved,
              pack.stockLimit - pack.stockReserved,
            );
            const full = left <= 0;
            return (
              <li key={pack.id} className="flex flex-col rounded-3xl border border-line bg-surface p-5 shadow-sm">
                <div className="mx-auto w-40 rounded-2xl bg-surface-2 p-3">
                  <PackImage pack={pack} locale={locale} sizes="160px" />
                </div>
                <div className="mt-4 flex items-center justify-between gap-2">
                  <h3 className="text-xl font-black">{pack.name[locale]}</h3>
                  <span className="font-black text-green-text">{formatPrice(pack.priceCents, locale)}</span>
                </div>
                <p className="mt-1 text-sm font-bold text-orange-text">
                  {t.home.releases} {formatDate(pack.releaseDate, locale)}
                </p>
                <div className="mt-4">
                  <StockBar left={Math.max(0, left)} total={pack.preorderLimit} label={t.home.preordersLeft} />
                </div>
                <div className="mt-auto pt-5">
                  {full ? (
                    <span className="block rounded-full bg-surface-2 py-3 text-center font-extrabold text-muted ring-1 ring-line">
                      {t.home.soldOut}
                    </span>
                  ) : (
                    <Link
                      href={`/shop/${pack.slug}`}
                      className="block rounded-full bg-yellow py-3 text-center font-extrabold text-[#2a2418] transition hover:brightness-95"
                    >
                      {t.home.preorder}
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* ---------- How it works ---------- */}
      <section aria-labelledby="how-title">
        <h2 id="how-title" className="mb-5 text-2xl font-black sm:text-3xl">
          {t.home.howTitle}
        </h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {t.home.how.map(([title, text], i) => (
            <li key={title} className="rounded-3xl border border-line bg-surface-2 p-5">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-orange text-lg font-black text-white">
                {i + 1}
              </span>
              <h3 className="mt-3 text-lg font-black">{title}</h3>
              <p className="mt-1 text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
