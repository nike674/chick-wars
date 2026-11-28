import type { Metadata } from "next";
import { redirect } from "next/navigation";
import CheckoutForm from "./CheckoutForm";
import { getT } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { getPickupPeople } from "@/lib/orders";
import { getSettings } from "@/lib/settings";
import { hasStripe } from "@/lib/stripe";
import { hasAdminKey } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/checkout");

  const supabase = await createClient();
  const [{ t, locale }, people, settings, { data: profile }] = await Promise.all([
    getT(),
    getPickupPeople(),
    getSettings(),
    supabase.from("profiles").select("full_name, phone").eq("id", user.id).maybeSingle(),
  ]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-12">
      <h1 className="mb-6 text-3xl font-black sm:text-4xl">{t.checkout.title}</h1>
      <CheckoutForm
        t={t.checkout}
        cartT={t.cart}
        closedText={t.shop.closed}
        locale={locale}
        people={people}
        boxnowFeeCents={settings.boxnowFeeCents}
        shopOpen={settings.shopOpen}
        cardEnabled={hasStripe && hasAdminKey}
        defaults={{ name: profile?.full_name ?? user.fullName ?? "", phone: profile?.phone ?? "" }}
      />
    </div>
  );
}
