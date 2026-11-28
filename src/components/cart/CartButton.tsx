"use client";

import Link from "next/link";
import { useCart } from "./CartProvider";

/** Cart icon in the header with the number of packs in the cart. */
export default function CartButton({ label }: { label: string }) {
  const { count } = useCart();
  return (
    <Link
      href="/cart"
      aria-label={count > 0 ? `${label} (${count})` : label}
      title={label}
      className="relative grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-text hover:bg-surface-2"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2" />
        <circle cx="10" cy="20" r="1.3" />
        <circle cx="17" cy="20" r="1.3" />
      </svg>
      {count > 0 && (
        <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-orange px-1 text-xs font-black text-white dark:text-[#1f0f05]">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
