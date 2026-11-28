"use server";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getLocale } from "@/i18n/server";
import { createCheckoutSession } from "@/lib/payments";
import { createClient } from "@/lib/supabase/server";

/** "Pay now" on an unpaid card order: opens a fresh Stripe payment page. */
export async function payNow(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const orderId = String(formData.get("order_id") ?? "");

  // Make sure it's this user's own order (RLS also enforces this).
  const supabase = await createClient();
  const { data: order } = await supabase
    .from("orders")
    .select("id, status, payment_method")
    .eq("id", orderId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!order || order.status !== "pending_payment" || order.payment_method !== "card") redirect(`/orders/${orderId}`);

  let url: string;
  try {
    url = await createCheckoutSession(order.id, user.email, await getLocale());
  } catch (e) {
    console.error("Pay now failed:", e);
    redirect(`/orders/${orderId}?payment=error`);
  }
  redirect(url);
}
