import { NextResponse, after, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { getStripe, hasStripe } from "@/lib/stripe";
import { notifyAdmins } from "@/lib/notify";
import { createAdminClient, hasAdminKey } from "@/lib/supabase/admin";

// Stripe calls this address to tell us about payments.
// The signature check proves the message really comes from Stripe.
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!hasStripe || !hasAdminKey || !secret) {
    return NextResponse.json({ error: "Payments not configured" }, { status: 500 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(await request.text(), signature, secret);
  } catch (e) {
    console.error("Stripe webhook signature check failed:", e);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const admin = createAdminClient();

  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const session = event.data.object;
      if (session.payment_status !== "paid") break; // e.g. bank transfer still on the way
      const orderId = session.metadata?.order_id;
      if (!orderId) break;

      const { data: order } = await admin
        .from("orders")
        .select("id, status, total_cents, stripe_session_id")
        .eq("id", orderId)
        .maybeSingle();
      if (!order) {
        console.error("Webhook: order not found", orderId);
        break;
      }
      if (order.stripe_session_id !== session.id) {
        console.error("Webhook: session does not match order", orderId, session.id);
        break;
      }
      if (session.amount_total !== order.total_cents || session.currency !== "eur") {
        console.error("Webhook: amount mismatch for order", orderId, session.amount_total, order.total_cents);
        break;
      }
      if (order.status === "pending_payment") {
        const { data: updated, error } = await admin
          .from("orders")
          .update({ status: "paid" })
          .eq("id", orderId)
          .eq("status", "pending_payment")
          .select("id");
        if (error) {
          console.error("Webhook: could not mark paid", error.message);
          return NextResponse.json({ error: "DB error" }, { status: 500 }); // Stripe will retry
        }
        if (updated?.length) after(() => notifyAdmins("paid", orderId));
      } else if (order.status === "cancelled") {
        // Paid after the order was cancelled: needs a refund by hand.
        console.error(`Webhook: order ${orderId} was paid but is cancelled – refund it in Stripe.`);
        await admin.from("orders").update({ admin_note: "PAID AFTER CANCELLATION – refund in Stripe" }).eq("id", orderId);
      }
      break;
    }

    case "checkout.session.expired":
    case "checkout.session.async_payment_failed": {
      // Unpaid in time: cancel the order so the packs go back on sale.
      const session = event.data.object;
      const orderId = session.metadata?.order_id;
      if (!orderId) break;
      const { data: cancelled } = await admin
        .from("orders")
        .update({ status: "cancelled" })
        .eq("id", orderId)
        .eq("stripe_session_id", session.id)
        .eq("status", "pending_payment")
        .select("id");
      if (cancelled?.length) after(() => notifyAdmins("cancelled", orderId));
      break;
    }
  }

  return NextResponse.json({ received: true });
}
