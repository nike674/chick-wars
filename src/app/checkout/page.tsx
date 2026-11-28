import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const { t } = await getT();
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="text-3xl font-black">{t.checkout.title}</h1>
      <p className="mt-3 text-muted">{t.checkout.comingSoon}</p>
      <Link href="/cart" className="mt-6 inline-block rounded-full bg-green px-6 py-3 font-bold text-on-green">
        {t.nav.cart}
      </Link>
    </div>
  );
}
