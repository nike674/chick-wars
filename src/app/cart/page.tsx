import type { Metadata } from "next";
import CartView from "./CartView";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Cart" };

export default async function CartPage() {
  const { t, locale } = await getT();
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-12">
      <h1 className="mb-6 text-3xl font-black sm:text-4xl">{t.cart.title}</h1>
      <CartView t={t.cart} closedText={t.shop.closed} locale={locale} />
    </div>
  );
}
