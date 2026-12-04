import { requireAdminPage } from "../guard";
import Link from "next/link";
import Flash from "../Flash";
import PackImage from "@/components/PackImage";
import StatusBadge from "@/components/StatusBadge";
import { getT } from "@/i18n/server";
import { formatDate, formatPrice } from "@/lib/format";
import { getPacks } from "@/lib/packs";

export default async function AdminPacksPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  // Check FIRST, on every admin page (a check only in layout.tsx is not enough).
  await requireAdminPage("/admin/packs");
  const sp = await searchParams;
  const { t, locale } = await getT();
  const a = t.admin.packs;
  const packs = await getPacks();

  return (
    <div>
      <Flash ok={sp.ok} error={sp.error} messages={t.admin.msg} errors={t.admin.err} />

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-black">{a.title}</h2>
        <Link href="/admin/packs/new" className="rounded-full bg-green px-5 py-2.5 font-extrabold text-on-green hover:bg-green-hover">
          {a.new}
        </Link>
      </div>

      {packs.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-line bg-surface p-5 text-center font-bold">{a.empty}</p>
      ) : (
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {packs.map((p) => (
            <li key={p.id}>
              <Link
                href={`/admin/packs/${p.id}`}
                className="flex gap-4 rounded-2xl border border-line bg-surface p-3 transition hover:bg-surface-2"
              >
                <div className="w-20 shrink-0">
                  <PackImage pack={p} locale={locale} sizes="80px" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-lg font-black">{p.name[locale]}</p>
                    <StatusBadge status={p.status} label={t.status[p.status]} />
                  </div>
                  <p className="mt-1 font-bold">{formatPrice(p.priceCents, locale)}</p>
                  <p className="text-sm text-muted">
                    {a.ordered}: {p.stockReserved} / {p.stockLimit}
                    {p.preorderLimit > 0 && ` · ${a.preordered}: ${p.preorderReserved} / ${p.preorderLimit}`}
                  </p>
                  <p className="text-sm text-muted">
                    {a.releaseDate}: {formatDate(p.releaseDate, locale)} · {p.images.length} 🖼️
                  </p>
                </div>
                <span className="self-center font-extrabold text-green-text">{a.edit} →</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
