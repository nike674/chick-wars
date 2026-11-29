import "server-only";
import { createClient } from "./supabase/server";
import { hasSupabase } from "./supabase/env";

export type OrderStatus = "awaiting_approval" | "pending_payment" | "paid" | "ready" | "sent" | "completed" | "cancelled";

export type Order = {
  id: string;
  orderNumber: number;
  status: OrderStatus;
  deliveryType: "pickup" | "boxnow";
  paymentMethod: "card" | "cash";
  pickupPerson: string | null;
  boxnowLocker: string | null;
  customerName: string | null;
  customerPhone: string | null;
  subtotalCents: number;
  deliveryFeeCents: number;
  totalCents: number;
  createdAt: string;
  items: { packName: string; quantity: number; unitPriceCents: number; isPreorder: boolean; slug: string | null }[];
};

const SELECT = `id, order_number, status, delivery_type, payment_method, boxnow_locker,
  customer_name, customer_phone, subtotal_cents, delivery_fee_cents, total_cents, created_at,
  pickup_people(name),
  order_items(pack_name, quantity, unit_price_cents, is_preorder, packs(slug, name_en, name_bg))`;

type Row = {
  id: string;
  order_number: number;
  status: OrderStatus;
  delivery_type: Order["deliveryType"];
  payment_method: Order["paymentMethod"];
  boxnow_locker: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  subtotal_cents: number;
  delivery_fee_cents: number;
  total_cents: number;
  created_at: string;
  pickup_people: { name: string } | null;
  order_items: {
    pack_name: string;
    quantity: number;
    unit_price_cents: number;
    is_preorder: boolean;
    packs: { slug: string; name_en: string; name_bg: string } | null;
  }[];
};

function toOrder(r: Row, locale: "en" | "bg"): Order {
  return {
    id: r.id,
    orderNumber: r.order_number,
    status: r.status,
    deliveryType: r.delivery_type,
    paymentMethod: r.payment_method,
    pickupPerson: r.pickup_people?.name ?? null,
    boxnowLocker: r.boxnow_locker,
    customerName: r.customer_name,
    customerPhone: r.customer_phone,
    subtotalCents: r.subtotal_cents,
    deliveryFeeCents: r.delivery_fee_cents,
    totalCents: r.total_cents,
    createdAt: r.created_at,
    items: r.order_items.map((i) => ({
      packName: i.packs ? (locale === "bg" ? i.packs.name_bg : i.packs.name_en) : i.pack_name,
      quantity: i.quantity,
      unitPriceCents: i.unit_price_cents,
      isPreorder: i.is_preorder,
      slug: i.packs?.slug ?? null,
    })),
  };
}

/** The logged-in user's own orders, newest first. */
export async function getMyOrders(userId: string, locale: "en" | "bg"): Promise<Order[]> {
  if (!hasSupabase) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(SELECT)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) console.error("Could not load orders:", error.message);
  return ((data ?? []) as unknown as Row[]).map((r) => toOrder(r, locale));
}

/** One of the logged-in user's orders (RLS + the user_id check keep others' orders hidden). */
export async function getMyOrder(userId: string, id: string, locale: "en" | "bg"): Promise<Order | null> {
  if (!hasSupabase || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("orders").select(SELECT).eq("id", id).eq("user_id", userId).maybeSingle();
  return data ? toOrder(data as unknown as Row, locale) : null;
}

export async function getPickupPeople(): Promise<{ id: string; name: string }[]> {
  if (!hasSupabase) return [];
  const supabase = await createClient();
  const { data } = await supabase.from("pickup_people").select("id, name").eq("active", true).order("position");
  return data ?? [];
}

/** Which label to show for a status (pending differs for cash and card). */
export function statusKey(o: Pick<Order, "status" | "paymentMethod">) {
  if (o.status === "pending_payment") return o.paymentMethod === "cash" ? "pending_cash" : "pending_card";
  return o.status;
}
