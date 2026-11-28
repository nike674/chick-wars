import "server-only";
import { createAdminClient } from "./supabase/admin";
import { getStripe } from "./stripe";
import { getOrigin } from "./url";

const THIRTY_MINUTES = 30 * 60;

/**
 * Creates a Stripe Checkout page for an order and remembers its ID on the order.
 * Amounts come from the database (the order was priced by place_order).
 */
export async function createCheckoutSession(orderId: string, email: string, locale: "en" | "bg") {
  const admin = createAdminClient();
  const { data: order, error } = await admin
    .from("orders")
    .select("id, order_number, status, payment_method, delivery_fee_cents, total_cents, stripe_session_id, order_items(pack_name, quantity, unit_price_cents, is_preorder)")
    .eq("id", orderId)
    .single();
  if (error || !order) throw new Error("Order not found");
  if (order.status !== "pending_payment" || order.payment_method !== "card") throw new Error("Order is not waiting for card payment");

  const stripe = getStripe();

  // If an older payment page is still open, close it so only one can be paid.
  if (order.stripe_session_id) {
    const old = await stripe.checkout.sessions.retrieve(order.stripe_session_id);
    if (old.status === "complete") throw new Error("Already paid");
    if (old.status === "open") await stripe.checkout.sessions.expire(old.id);
  }

  const items = order.order_items as { pack_name: string; quantity: number; unit_price_cents: number; is_preorder: boolean }[];
  const line_items = items.map((i) => ({
    quantity: i.quantity,
    price_data: {
      currency: "eur",
      unit_amount: i.unit_price_cents,
      product_data: { name: `Chick Wars – ${i.pack_name}${i.is_preorder ? " (pre-order)" : ""}` },
    },
  }));
  if (order.delivery_fee_cents > 0) {
    line_items.push({
      quantity: 1,
      price_data: { currency: "eur", unit_amount: order.delivery_fee_cents, product_data: { name: "Box Now delivery" } },
    });
  }

  const origin = await getOrigin();
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    line_items,
    customer_email: email || undefined,
    client_reference_id: order.id,
    metadata: { order_id: order.id, order_number: String(order.order_number) },
    payment_intent_data: { metadata: { order_id: order.id, order_number: String(order.order_number) } },
    expires_at: Math.floor(Date.now() / 1000) + THIRTY_MINUTES + 60,
    locale: locale === "bg" ? "bg" : "en",
    success_url: `${origin}/orders/${order.id}?paid=1`,
    cancel_url: `${origin}/orders/${order.id}?payment=cancelled`,
  });

  if (session.amount_total !== order.total_cents) {
    await stripe.checkout.sessions.expire(session.id);
    throw new Error(`Amount mismatch: Stripe ${session.amount_total} vs order ${order.total_cents}`);
  }

  const { error: updateError } = await admin.from("orders").update({ stripe_session_id: session.id }).eq("id", order.id);
  if (updateError) {
    await stripe.checkout.sessions.expire(session.id);
    throw new Error(updateError.message);
  }

  return session.url!;
}

/** Cancels an unpaid order (its packs go back on sale automatically). */
export async function cancelUnpaidOrder(orderId: string) {
  const admin = createAdminClient();
  await admin.from("orders").update({ status: "cancelled" }).eq("id", orderId).eq("status", "pending_payment");
}
