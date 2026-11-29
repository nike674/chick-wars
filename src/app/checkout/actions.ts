"use server";

import { after } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { notifyAdmins } from "@/lib/notify";
import { cancelUnpaidOrder, createCheckoutSession } from "@/lib/payments";
import { hasStripe } from "@/lib/stripe";
import { hasAdminKey } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type CheckoutInput = {
  items: { packId: string; qty: number }[];
  deliveryType: "pickup" | "boxnow";
  paymentMethod: "card" | "cash";
  pickupPersonId: string | null;
  boxnowLocker: string;
  name: string;
  phone: string;
  locale: "en" | "bg";
};

export type CheckoutResult =
  | { ok: true; redirectTo: string }
  | { ok: false; error: string; packName?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function placeOrder(input: CheckoutInput): Promise<CheckoutResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "login" };
  if (!user.approved) return { ok: false, error: "approval" };

  // --- Check the form (the database checks again) ---
  const deliveryType = input.deliveryType === "boxnow" ? "boxnow" : "pickup";
  const paymentMethod = deliveryType === "boxnow" ? "card" : input.paymentMethod === "card" ? "card" : "cash";
  if (input.deliveryType === "boxnow" && input.paymentMethod !== "card") return { ok: false, error: "boxnowCard" };

  const name = String(input.name ?? "").trim().slice(0, 100);
  const phone = String(input.phone ?? "").trim().slice(0, 30);
  if (name.length < 2 || !/^[+0-9 ()-]{6,30}$/.test(phone)) return { ok: false, error: "details" };

  const locker = String(input.boxnowLocker ?? "").trim().slice(0, 200);
  if (deliveryType === "boxnow" && locker.length < 3) return { ok: false, error: "locker" };
  if (deliveryType === "pickup" && !(input.pickupPersonId && UUID.test(input.pickupPersonId))) {
    return { ok: false, error: "person" };
  }

  const items = (Array.isArray(input.items) ? input.items : [])
    .filter((i) => i && UUID.test(i.packId) && Number.isInteger(i.qty) && i.qty > 0)
    .slice(0, 50)
    .map((i) => ({ pack_id: i.packId, quantity: Math.min(i.qty, 50) }));
  if (items.length === 0) return { ok: false, error: "empty" };

  // Don't create a card order if card payments aren't configured.
  if (paymentMethod === "card" && !(hasStripe && hasAdminKey)) return { ok: false, error: "cardOff" };

  // --- Create the order: prices, fee and stock are handled in the database ---
  const supabase = await createClient();
  const { data: order, error } = await supabase.rpc("place_order", {
    p_items: items,
    p_delivery_type: deliveryType,
    p_payment_method: paymentMethod,
    p_pickup_person_id: deliveryType === "pickup" ? input.pickupPersonId : null,
    p_boxnow_locker: deliveryType === "boxnow" ? locker : null,
    p_customer_name: name,
    p_customer_phone: phone,
  });

  if (error || !order) {
    const msg = error?.message ?? "";
    const stock = msg.match(/Not enough stock for "(.*)"/);
    if (stock) return { ok: false, error: "stock", packName: stock[1] };
    if (msg.includes("shop is closed")) return { ok: false, error: "closed" };
    if (msg.includes("cart is empty")) return { ok: false, error: "empty" };
    if (msg.includes("choose who")) return { ok: false, error: "person" };
    if (msg.includes("paid by card")) return { ok: false, error: "boxnowCard" };
    if (msg.includes("logged in")) return { ok: false, error: "login" };
    if (msg.includes("waiting for approval")) return { ok: false, error: "approval" };
    console.error("place_order failed:", msg);
    return { ok: false, error: "generic" };
  }

  // Remember name and phone for next time (ignore failures).
  await supabase.from("profiles").update({ full_name: name, phone }).eq("id", user.id);

  const orderId = (order as { id: string }).id;
  if (paymentMethod === "cash") {
    after(() => notifyAdmins("new", orderId)); // runs after the customer gets their answer
    return { ok: true, redirectTo: `/orders/${orderId}?placed=1` };
  }

  // --- Card: send the customer to Stripe ---
  try {
    const url = await createCheckoutSession(orderId, user.email, input.locale);
    after(() => notifyAdmins("new", orderId));
    return { ok: true, redirectTo: url };
  } catch (e) {
    console.error("Stripe checkout failed:", e);
    await cancelUnpaidOrder(orderId); // give the packs back
    return { ok: false, error: "payment" };
  }
}
