"use client";

import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/components/cart/CartProvider";
import type { Dict } from "@/i18n/dictionaries";

/** Quantity picker + "Add to cart" / "Pre-order" button. */
export default function AddToCart({
  packId,
  max,
  preorder,
  t,
}: {
  packId: string;
  max: number; // how many can still be ordered (already limited by stock)
  preorder: boolean;
  t: Dict["pack"];
}) {
  const { lines, add, ready } = useCart();
  const inCart = lines.find((l) => l.packId === packId)?.qty ?? 0;
  const canAdd = Math.max(0, max - inCart);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const q = Math.min(qty, Math.max(1, canAdd));

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="sr-only" htmlFor="qty">
          {t.quantity}
        </label>
        <div className="flex items-center rounded-full border border-line bg-bg">
          <button
            type="button"
            aria-label="−"
            onClick={() => setQty(Math.max(1, q - 1))}
            disabled={q <= 1}
            className="grid h-12 w-12 place-items-center rounded-full text-2xl font-black hover:bg-surface-2 disabled:opacity-30"
          >
            −
          </button>
          <input
            id="qty"
            inputMode="numeric"
            value={q}
            onChange={(e) => {
              const n = parseInt(e.target.value.replace(/\D/g, ""), 10);
              setQty(Number.isNaN(n) ? 1 : Math.max(1, Math.min(canAdd || 1, n)));
            }}
            className="w-12 bg-transparent text-center text-lg font-black focus:outline-none"
          />
          <button
            type="button"
            aria-label="+"
            onClick={() => setQty(Math.min(canAdd, q + 1))}
            disabled={q >= canAdd}
            className="grid h-12 w-12 place-items-center rounded-full text-2xl font-black hover:bg-surface-2 disabled:opacity-30"
          >
            +
          </button>
        </div>

        <button
          type="button"
          disabled={!ready || canAdd === 0}
          onClick={() => {
            add(packId, q, max);
            setQty(1);
            setAdded(true);
          }}
          className={`flex-1 rounded-full px-6 py-3.5 text-lg font-extrabold transition disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none ${
            preorder ? "bg-yellow text-[#2a2418] hover:brightness-95" : "bg-green text-on-green hover:bg-green-hover"
          }`}
        >
          {preorder ? t.preorder : t.addToCart}
        </button>
      </div>

      <p className="mt-2 text-sm text-muted">
        {t.max} {max}
        {inCart > 0 && ` · ${inCart} ${t.inCart}`}
      </p>

      {added && (
        <p role="status" className="mt-3 flex flex-wrap items-center gap-3 font-bold text-green-text">
          ✓ {t.added}
          <Link href="/cart" className="rounded-full border border-line bg-surface px-4 py-1.5 text-text hover:bg-surface-2">
            {t.goToCart}
          </Link>
        </p>
      )}
    </div>
  );
}
