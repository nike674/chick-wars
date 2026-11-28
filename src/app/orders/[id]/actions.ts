"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { notifyAdmins } from "@/lib/notify";
import { getStripe, hasStripe } from "@/lib/stripe";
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

/** Customer cancels their own unpaid order (the database checks it's theirs and unpaid). */
export async function cancelMyOrder(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const orderId = String(formData.get("order_id") ?? "");

  const supabase = await createClient();
  const { data: order, error } = await supabase.rpc("cancel_my_order", { p_order_id: orderId });
  if (error || !order) {
    if (error) console.error("cancel_my_order:", error.message);
    redirect(`/orders/${orderId}?cancel=failed`);
  }

  // Close an open card payment page so it can't be paid any more.
  const sessionId = (order as { stripe_session_id: string | null }).stripe_session_id;
  if (sessionId && hasStripe) {
    try {
      const s = await getStripe().checkout.sessions.retrieve(sessionId);
      if (s.status === "open") await getStripe().checkout.sessions.expire(sessionId);
    } catch (e) {
      console.error("Could not expire Stripe session:", e);
    }
  }

  after(() => notifyAdmins("cancelled", orderId));
  redirect(`/orders/${orderId}?cancel=done`);
}
