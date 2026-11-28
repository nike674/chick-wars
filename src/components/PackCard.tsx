import Link from "next/link";
import PackImage from "./PackImage";
import StatusBadge from "./StatusBadge";
import StockBar from "./StockBar";
import { formatDate, formatPrice } from "@/lib/format";
import { displayStatus, orderableLeft } from "@/lib/stock";
import type { Pack } from "@/lib/types";
import type { Dict, Locale } from "@/i18n/dictionaries";

/** One pack in the shop grid. The whole card links to the pack page. */
export default function PackCard({ pack, t, locale }: { pack: Pack; t: Dict; locale: Locale }) {
  const status = displayStatus(pack);
  const left = orderableLeft(pack);
  const muted = status === "archived" || status === "sold_out";
  const upcoming = pack.status === "upcoming";

  return (
    <li className="group relative flex flex-col rounded-3xl border border-line bg-surface p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className={`mx-auto w-full max-w-[200px] rounded-2xl bg-surface-2 p-3 ${muted ? "opacity-70 grayscale-[40%]" : ""}`}>
        <PackImage pack={pack} locale={locale} sizes="200px" />
      </div>
      <div className="mt-4 flex items-start justify-between gap-2">
        <h3 className="text-xl font-black">
          <Link href={`/shop/${pack.slug}`} className="after:absolute after:inset-0 after:rounded-3xl">
            {pack.name[locale]}
          </Link>
        </h3>
        <span className="shrink-0 font-black text-green-text">{formatPrice(pack.priceCents, locale)}</span>
      </div>
      <div className="mt-2">
        <StatusBadge status={status} label={t.status[status]} />
      </div>
      <p className="mt-2 text-sm font-bold text-orange-text">
        {upcoming ? t.shop.releases : t.shop.released} {formatDate(pack.releaseDate, locale)}
      </p>
      {(status === "available" || upcoming) && (
        <div className="mt-auto pt-4">
          {!upcoming ? (
            <StockBar left={left} total={pack.stockLimit} label={t.shop.left} />
          ) : (
            <StockBar left={left} total={pack.preorderLimit} label={t.shop.preordersLeft} />
          )}
        </div>
      )}
    </li>
  );
}
