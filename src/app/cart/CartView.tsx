"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useCart } from "@/components/cart/CartProvider";
import PackArt from "@/components/PackArt";
import { formatPrice } from "@/lib/format";
import { MAX_PER_ORDER } from "@/lib/stock";
import { getCartPacks, type CartPack } from "./actions";
import type { Dict, Locale } from "@/i18n/dictionaries";

type Props = { t: Dict["cart"]; closedText: string; locale: Locale };

export default function CartView({ t, closedText, locale }: Props) {
  const { lines, ready, setQty, remove } = useCart();
  const [packs, setPacks] = useState<Record<string, CartPack> | null>(null);
  const [shopOpen, setShopOpen] = useState(true);
  const [reduced, setReduced] = useState<Record<string, number>>({});

  // Re-load prices and stock from the server whenever the set of packs changes.
  const idsKey = useMemo(() => lines.map((l) => l.packId).sort().join(","), [lines]);
  useEffect(() => {
    if (!ready) return;
    if (!idsKey) {
      setPacks({});
      return;
    }
    let cancelled = false;
    getCartPacks(idsKey.split(",")).then((res) => {
      if (cancelled) return;
      setPacks(Object.fromEntries(res.packs.map((p) => [p.id, p])));
      setShopOpen(res.shopOpen);
    });
    return () => {
      cancelled = true;
    };
  }, [idsKey, ready]);

  // If someone asks for more than is left, lower the quantity and say so.
  useEffect(() => {
    if (!packs) return;
    for (const line of lines) {
      const pack = packs[line.packId];
      if (pack && pack.left > 0 && line.qty > pack.left) {
        setReduced((r) => ({ ...r, [line.packId]: pack.left }));
        setQty(line.packId, pack.left);
      }
    }
  }, [packs, lines, setQty]);

  if (!ready || packs === null) {
    return <p className="py-10 text-center text-muted">{t.loading}</p>;
  }

  if (lines.length === 0) {
    return (
      <div className="py-10 text-center">
        <p className="text-lg text-muted">{t.empty}</p>
        <Link href="/shop" className="mt-5 inline-block rounded-full bg-green px-6 py-3 font-extrabold text-on-green hover:bg-green-hover">
          {t.browse}
        </Link>
      </div>
    );
  }

  const rows = lines.map((line) => ({ line, pack: packs[line.packId] }));
  const hasProblem = rows.some(({ pack }) => !pack || pack.left === 0);
  const subtotal = rows.reduce((sum, { line, pack }) => (pack && pack.left > 0 ? sum + pack.priceCents * line.qty : sum), 0);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
      <ul className="space-y-4">
        {rows.map(({ line, pack }) => {
          const unavailable = !pack || pack.left === 0;
          const max = pack ? Math.min(pack.left, MAX_PER_ORDER) : 0;
          return (
            <li key={line.packId} className="flex gap-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <div className="w-20 shrink-0 sm:w-24">
                {pack?.image ? (
                  <div className="relative aspect-[3/4] overflow-hidden rounded-xl">
                    <Image src={pack.image} alt="" fill sizes="96px" className="object-cover" />
                  </div>
                ) : (
                  <PackArt name={pack?.name[locale] ?? "?"} color={pack?.color ?? "#999"} className="w-full" />
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {pack ? (
                      <Link href={`/shop/${pack.slug}`} className="text-lg font-black hover:underline">
                        {pack.name[locale]}
                      </Link>
                    ) : (
                      <span className="text-lg font-black text-muted">—</span>
                    )}
                    {pack?.status === "upcoming" && (
                      <span className="ml-2 inline-block rounded-full bg-yellow px-2 py-0.5 align-middle text-xs font-extrabold text-[#2a2418]">
                        {t.preorderTag}
                      </span>
                    )}
                    {pack && <p className="text-muted">{formatPrice(pack.priceCents, locale)}</p>}
                  </div>
                  {pack && !unavailable && (
                    <p className="shrink-0 text-lg font-black">{formatPrice(pack.priceCents * line.qty, locale)}</p>
                  )}
                </div>

                {unavailable ? (
                  <p role="alert" className="mt-2 font-bold text-danger">{t.unavailable}</p>
                ) : (
                  reduced[line.packId] !== undefined && (
                    <p role="status" className="mt-2 text-sm font-bold text-orange-text">
                      {t.reduced.replace("{n}", String(reduced[line.packId]))}
                    </p>
                  )
                )}

                <div className="mt-auto flex items-center justify-between gap-3 pt-3">
                  {!unavailable ? (
                    <div className="flex items-center rounded-full border border-line bg-bg">
                      <button
                        type="button"
                        aria-label={t.decrease}
                        onClick={() => setQty(line.packId, line.qty - 1)}
                        className="grid h-10 w-10 place-items-center rounded-full text-xl font-black hover:bg-surface-2"
                      >
                        −
                      </button>
                      <span className="w-8 text-center font-black" aria-live="polite">{line.qty}</span>
                      <button
                        type="button"
                        aria-label={t.increase}
                        disabled={line.qty >= max}
                        onClick={() => setQty(line.packId, Math.min(max, line.qty + 1))}
                        className="grid h-10 w-10 place-items-center rounded-full text-xl font-black hover:bg-surface-2 disabled:opacity-30"
                      >
                        +
                      </button>
                    </div>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    onClick={() => remove(line.packId)}
                    className="rounded-full px-3 py-2 font-bold text-muted underline-offset-4 hover:text-danger hover:underline"
                  >
                    {t.remove}
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <aside className="rounded-3xl border border-line bg-surface p-5 shadow-sm lg:sticky lg:top-24">
        <div className="flex items-baseline justify-between">
          <span className="text-lg font-bold">{t.subtotal}</span>
          <span className="text-2xl font-black">{formatPrice(subtotal, locale)}</span>
        </div>
        <p className="mt-2 text-sm text-muted">{t.deliveryNote}</p>
        {!shopOpen && (
          <p role="alert" className="mt-4 rounded-xl bg-yellow-soft px-4 py-3 text-sm font-bold">{closedText}</p>
        )}
        {hasProblem || !shopOpen ? (
          <span className="mt-5 block cursor-not-allowed rounded-full bg-surface-2 py-3.5 text-center text-lg font-extrabold text-muted ring-1 ring-line">
            {t.checkout}
          </span>
        ) : (
          <Link
            href="/checkout"
            className="mt-5 block rounded-full bg-green py-3.5 text-center text-lg font-extrabold text-on-green transition hover:bg-green-hover"
          >
            {t.checkout}
          </Link>
        )}
        <p className="mt-3 text-center text-sm text-muted">{t.loginNote}</p>
      </aside>
    </div>
  );
}
