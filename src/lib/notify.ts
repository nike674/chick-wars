import "server-only";
import * as webpush from "web-push";
import { createAdminClient, hasAdminKey } from "./supabase/admin";

export type NotifyKind = "new" | "paid" | "cancelled";

type Sub = { id: string; endpoint: string; p256dh: string; auth: string; locale: "en" | "bg" };

// ---------------------------------------------------------------------------
// Signing keys ("VAPID"). Generated once and kept in the private app_secrets
// table, so nobody has to copy keys around.
// ---------------------------------------------------------------------------
let cachedKeys: { publicKey: string; privateKey: string } | null = null;

// "Who is sending" – push services (especially Apple) want a real https address or email.
const SUBJECT = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "https://chick-wars.vercel.app";

export async function getVapidKeys() {
  if (cachedKeys) return cachedKeys;
  const admin = createAdminClient();
  const read = async () => {
    const { data, error } = await admin.from("app_secrets").select("key, value").in("key", ["vapid_public", "vapid_private"]);
    if (error) throw new Error(`app_secrets: ${error.message}`);
    const map = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
    return map.vapid_public && map.vapid_private ? { publicKey: map.vapid_public, privateKey: map.vapid_private } : null;
  };

  let keys = await read();
  if (!keys) {
    const fresh = webpush.generateVAPIDKeys();
    // ignoreDuplicates: if two requests race, the first one's keys win.
    await admin.from("app_secrets").upsert(
      [
        { key: "vapid_public", value: fresh.publicKey },
        { key: "vapid_private", value: fresh.privateKey },
      ],
      { onConflict: "key", ignoreDuplicates: true },
    );
    keys = await read();
  }
  if (!keys) throw new Error("Could not create notification keys");
  cachedKeys = keys;
  return keys;
}

// ---------------------------------------------------------------------------
// Message text
// ---------------------------------------------------------------------------
function money(cents: number, locale: "en" | "bg") {
  return new Intl.NumberFormat(locale === "bg" ? "bg-BG" : "en-IE", { style: "currency", currency: "EUR" }).format(cents / 100);
}

function packs(n: number, locale: "en" | "bg") {
  return locale === "bg" ? `${n} ${n === 1 ? "пакет" : "пакета"}` : `${n} ${n === 1 ? "pack" : "packs"}`;
}

type OrderInfo = {
  id: string;
  order_number: number;
  customer_name: string | null;
  delivery_type: "pickup" | "boxnow";
  payment_method: "card" | "cash";
  total_cents: number;
  pickup_people: { name: string } | null;
  profiles: { email: string; full_name: string | null } | null;
  order_items: { quantity: number }[];
};

export function buildMessage(kind: NotifyKind, o: OrderInfo, locale: "en" | "bg") {
  const who = o.customer_name || o.profiles?.full_name || o.profiles?.email || (locale === "bg" ? "Клиент" : "A customer");
  const count = o.order_items.reduce((n, i) => n + i.quantity, 0);
  const total = money(o.total_cents, locale);
  const bg = locale === "bg";

  const delivery =
    o.delivery_type === "boxnow"
      ? "Box Now"
      : bg
        ? `Лично${o.pickup_people ? ` от ${o.pickup_people.name}` : ""}`
        : `Pickup${o.pickup_people ? ` from ${o.pickup_people.name}` : ""}`;
  const pay = o.payment_method === "cash" ? (bg ? "в брой" : "cash") : bg ? "карта" : "card";

  if (kind === "new") {
    const waiting = o.payment_method === "card" ? (bg ? " · очаква плащане" : " · awaiting payment") : "";
    return {
      title: bg ? `🐣 Нова поръчка #${o.order_number}` : `🐣 New order #${o.order_number}`,
      body: bg
        ? `${who} поръча ${packs(count, locale)} · ${total} · ${delivery} (${pay})${waiting}`
        : `${who} ordered ${packs(count, locale)} · ${total} · ${delivery} (${pay})${waiting}`,
    };
  }
  if (kind === "paid") {
    return {
      title: bg ? `💳 Поръчка #${o.order_number} е платена` : `💳 Order #${o.order_number} paid`,
      body: bg ? `${who} плати ${total} с карта.` : `${who} paid ${total} by card.`,
    };
  }
  return {
    title: bg ? `❌ Поръчка #${o.order_number} е отказана` : `❌ Order #${o.order_number} cancelled`,
    body: bg
      ? `Поръчката на ${who} (${total}) е отказана. Пакетите са върнати в продажба.`
      : `${who}'s order (${total}) was cancelled. The packs are back on sale.`,
  };
}

// ---------------------------------------------------------------------------
// Sending
// ---------------------------------------------------------------------------
export type SendReport = { devices: number; sent: number; failed: string[] };

async function sendTo(
  subs: Sub[],
  build: (locale: "en" | "bg") => { title: string; body: string; url: string; tag?: string },
): Promise<SendReport> {
  const report: SendReport = { devices: subs.length, sent: 0, failed: [] };
  if (subs.length === 0) return report;
  const keys = await getVapidKeys();
  const admin = createAdminClient();
  const gone: string[] = [];

  await Promise.allSettled(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(build(s.locale)),
          {
            TTL: 60 * 60 * 24,
            urgency: "high",
            vapidDetails: { subject: SUBJECT, publicKey: keys.publicKey, privateKey: keys.privateKey },
          },
        );
        report.sent++;
      } catch (e) {
        const err = e as { statusCode?: number; body?: string; message?: string };
        const host = (() => {
          try {
            return new URL(s.endpoint).host;
          } catch {
            return "?";
          }
        })();
        report.failed.push(`${host}: ${err.statusCode ?? ""} ${(err.body || err.message || "").slice(0, 120)}`.trim());
        if (err.statusCode === 404 || err.statusCode === 410) gone.push(s.id); // phone unsubscribed / app removed
        console.error("Push failed:", host, err.statusCode, err.body || err.message);
      }
    }),
  );

  if (gone.length) await admin.from("push_subscriptions").delete().in("id", gone);
  return report;
}

/** Notify every admin and the Owner about an order. Never throws. */
export async function notifyAdmins(kind: NotifyKind, orderId: string) {
  if (!hasAdminKey) return;
  try {
    const admin = createAdminClient();
    const { data: order } = await admin
      .from("orders")
      .select(
        "id, order_number, customer_name, delivery_type, payment_method, total_cents, pickup_people(name), profiles(email, full_name), order_items(quantity)",
      )
      .eq("id", orderId)
      .maybeSingle();
    if (!order) {
      console.error("notifyAdmins: order not found", orderId);
      return;
    }

    const { data: subs, error } = await admin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth, locale, profiles!inner(role)")
      .in("profiles.role", ["admin", "owner"]);
    if (error) throw new Error(error.message);

    const o = order as unknown as OrderInfo;
    const report = await sendTo((subs ?? []) as unknown as Sub[], (locale) => ({
      ...buildMessage(kind, o, locale),
      url: "/admin",
      tag: `order-${o.id}-${kind}`,
    }));
    console.log(`notifyAdmins(${kind}, #${o.order_number}):`, JSON.stringify(report));
  } catch (e) {
    console.error("notifyAdmins failed:", e);
  }
}

/** Tell admins a new account is waiting for approval. Never throws. */
export async function notifyAdminsSignup(userId: string) {
  if (!hasAdminKey) return;
  try {
    const admin = createAdminClient();
    const { data: p } = await admin.from("profiles").select("email, full_name, school_class").eq("id", userId).maybeSingle();
    if (!p) return;
    const { data: subs } = await admin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth, locale, profiles!inner(role)")
      .in("profiles.role", ["admin", "owner"]);
    const who = p.full_name || p.email;
    const cls = p.school_class ? ` (${p.school_class})` : "";
    const report = await sendTo((subs ?? []) as unknown as Sub[], (locale) => ({
      title: locale === "bg" ? "👋 Нова регистрация" : "👋 New sign-up",
      body:
        locale === "bg"
          ? `${who}${cls} чака одобрение. Одобрете само ако го/я познавате.`
          : `${who}${cls} is waiting for approval. Only approve if you know them.`,
      url: "/admin",
      tag: `signup-${userId}`,
    }));
    console.log("notifyAdminsSignup:", JSON.stringify(report));
  } catch (e) {
    console.error("notifyAdminsSignup failed:", e);
  }
}

/** A test message to one person's devices (from the "Send test" button). */
export async function notifyUserTest(userId: string): Promise<SendReport> {
  const admin = createAdminClient();
  const { data } = await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth, locale").eq("user_id", userId);
  return sendTo((data ?? []) as Sub[], (locale) => ({
    title: locale === "bg" ? "🐣 Chick Wars" : "🐣 Chick Wars",
    body: locale === "bg" ? "Известията работят! Ще получавате съобщение за всяка поръчка." : "Notifications work! You'll get a message for every order.",
    url: "/account",
    tag: "test",
  }));
}
