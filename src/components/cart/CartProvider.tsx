"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type CartLine = { packId: string; qty: number };

type CartContextValue = {
  lines: CartLine[];
  ready: boolean; // false until the saved cart has been loaded
  count: number;
  add: (packId: string, qty: number, max: number) => void;
  setQty: (packId: string, qty: number) => void;
  remove: (packId: string) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "chickwars-cart-v1";

function load(): CartLine[] {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((l) => l && typeof l.packId === "string" && Number.isInteger(l.qty) && l.qty > 0)
      .map((l) => ({ packId: l.packId, qty: l.qty }));
  } catch {
    return [];
  }
}

/**
 * The cart lives in this browser (localStorage). It only stores pack IDs and
 * quantities. Prices and stock are always looked up again on the server.
 */
export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setLines(load());
    setReady(true);
    // Keep several open tabs in sync.
    const onStorage = (e: StorageEvent) => e.key === STORAGE_KEY && setLines(load());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {}
  }, [lines, ready]);

  const add = useCallback((packId: string, qty: number, max: number) => {
    setLines((prev) => {
      const existing = prev.find((l) => l.packId === packId);
      const nextQty = Math.min(max, (existing?.qty ?? 0) + qty);
      if (nextQty <= 0) return prev;
      return existing
        ? prev.map((l) => (l.packId === packId ? { ...l, qty: nextQty } : l))
        : [...prev, { packId, qty: nextQty }];
    });
  }, []);

  const setQty = useCallback((packId: string, qty: number) => {
    setLines((prev) =>
      qty <= 0 ? prev.filter((l) => l.packId !== packId) : prev.map((l) => (l.packId === packId ? { ...l, qty } : l)),
    );
  }, []);

  const remove = useCallback((packId: string) => setLines((prev) => prev.filter((l) => l.packId !== packId)), []);
  const clear = useCallback(() => setLines([]), []);

  const value = useMemo(
    () => ({ lines, ready, count: lines.reduce((n, l) => n + l.qty, 0), add, setQty, remove, clear }),
    [lines, ready, add, setQty, remove, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
