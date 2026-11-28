import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import AddToCart from "./AddToCart";
import Gallery from "@/components/Gallery";
import StatusBadge from "@/components/StatusBadge";
import StockBar from "@/components/StockBar";
import { getT } from "@/i18n/server";
import { formatDate, formatPrice } from "@/lib/format";
import { getPackBySlug } from "@/lib/packs";
import { getSettings } from "@/lib/settings";
import { MAX_PER_ORDER, displayStatus, orderableLeft } from "@/lib/stock";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [pack, { locale }] = await Promise.all([getPackBySlug(slug), getT()]);
  return pack ? { title: pack.name[locale], description: pack.description[locale] } : {};
}

export default async function PackPage({ params }: Props) {
  const { slug } = await params;
  const [pack, { t, locale }, settings] = await Promise.all([getPackBySlug(slug), getT(), getSettings()]);
  if (!pack) notFound();

  const status = displayStatus(pack);
  const left = orderableLeft(pack);
  const preorder = pack.status === "upcoming";
  const orderable = left > 0 && settings.shopOpen && (pack.status === "available" || preorder);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
      <Link href="/shop" className="inline-flex items-center gap-1 font-bold text-muted hover:text-text">
        ‹ {t.pack.back}
      </Link>

      <div className="mt-4 grid gap-8 md:grid-cols-2 md:items-start">
        <Gallery images={pack.images} name={pack.name[locale]} color={pack.color} labels={t.pack} />

        <div>
          <StatusBadge status={status} label={t.status[status]} />
          <h1 className="mt-3 text-4xl font-black sm:text-5xl">{pack.name[locale]}</h1>
          <p className="mt-3 whitespace-pre-line text-lg text-muted">{pack.description[locale]}</p>

          <p className="mt-6 text-4xl font-black text-green-text">{formatPrice(pack.priceCents, locale)}</p>

          <dl className="mt-6 grid grid-cols-2 gap-4 rounded-2xl border border-line bg-surface-2 p-4">
            <div>
              <dt className="text-sm font-bold text-muted">{t.pack.releaseDate}</dt>
              <dd className="font-black">{formatDate(pack.releaseDate, locale)}</dd>
            </div>
            <div>
              <dt className="text-sm font-bold text-muted">{preorder ? t.pack.preorderStock : t.pack.stock}</dt>
              <dd className="font-black">
                {preorder ? `${left} / ${pack.preorderLimit}` : `${Math.max(0, pack.stockLimit - pack.stockReserved)} / ${pack.stockLimit}`}
              </dd>
            </div>
          </dl>

          {(status === "available" || preorder) && (
            <div className="mt-5">
              <StockBar
                left={left}
                total={preorder ? pack.preorderLimit : pack.stockLimit}
                label={preorder ? t.shop.preordersLeft : t.shop.left}
              />
            </div>
          )}

          <div className="mt-6">
            {!settings.shopOpen ? (
              <p className="rounded-2xl bg-yellow-soft px-5 py-4 font-bold">{t.shop.closed}</p>
            ) : orderable ? (
              <>
                {preorder && <p className="mb-3 font-bold text-orange-text">{t.pack.preorderNote}</p>}
                <AddToCart packId={pack.id} max={Math.min(left, MAX_PER_ORDER)} preorder={preorder} t={t.pack} />
              </>
            ) : status === "archived" ? (
              <p className="rounded-2xl bg-surface-2 px-5 py-4 font-bold text-muted ring-1 ring-line">{t.pack.pastCollection}</p>
            ) : (
              <span className="inline-block rounded-full bg-surface-2 px-8 py-3.5 text-lg font-extrabold text-muted ring-1 ring-line">
                {t.pack.soldOut}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
