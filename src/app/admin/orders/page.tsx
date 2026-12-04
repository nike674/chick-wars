import { requireAdminPage } from "../guard";
import { changeOrderStatus } from "../actions";
import Flash from "../Flash";
import SubmitButton from "../SubmitButton";
import { nextStatuses } from "../order-flow";
import OrderStatusBadge from "@/components/OrderStatusBadge";
import { getT } from "@/i18n/server";
import { formatDate, formatPrice } from "@/lib/format";
import type { OrderStatus } from "@/lib/orders";
import { createClient } from "@/lib/supabase/server";

type Row = {
  id: string;
  order_number: number;
  status: OrderStatus;
  created_at: string;
  paid_at: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  delivery_type: "pickup" | "boxnow";
  payment_method: "card" | "cash";
  boxnow_locker: string | null;
  total_cents: number;
  admin_note: string | null;
  pickup_people: { name: string } | null;
  profiles: { email: string; full_name: string | null } | null;
  order_items: { pack_name: string; quantity: number; is_preorder: boolean }[];
};

const STATUSES: OrderStatus[] = ["awaiting_approval", "pending_payment", "paid", "ready", "sent", "completed", "cancelled"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LIMIT = 200;

type SP = { status?: string; delivery?: string; pickup?: string; ok?: string; error?: string };

export default async function AdminOrdersPage({ searchParams }: { searchParams: Promise<SP> }) {
  // Check FIRST, on every admin page (a check only in layout.tsx is not enough).
  await requireAdminPage("/admin/orders");
  const sp = await searchParams;
  const { t, locale } = await getT();
  const a = t.admin.orders;

  const status = STATUSES.includes(sp.status as OrderStatus) ? (sp.status as OrderStatus) : "";
  const delivery = sp.delivery === "pickup" || sp.delivery === "boxnow" ? sp.delivery : "";
  const pickup = UUID.test(sp.pickup ?? "") ? sp.pickup! : "";

  const supabase = await createClient();
  let query = supabase
    .from("orders")
    .select(
      "id, order_number, status, created_at, paid_at, customer_name, customer_phone, delivery_type, payment_method, boxnow_locker, total_cents, admin_note, pickup_people(name), profiles(email, full_name), order_items(pack_name, quantity, is_preorder)",
    )
    .order("created_at", { ascending: false })
    .limit(LIMIT);
  if (status) query = query.eq("status", status);
  if (delivery) query = query.eq("delivery_type", delivery);
  if (pickup) query = query.eq("pickup_person_id", pickup);
  const [{ data, error }, { data: people }] = await Promise.all([
    query,
    supabase.from("pickup_people").select("id, name").order("position"),
  ]);
  if (error) console.error("Admin orders:", error.message);
  const orders = (data ?? []) as unknown as Row[];

  // Keep the filters when coming back after pressing a button.
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (delivery) params.set("delivery", delivery);
  if (pickup) params.set("pickup", pickup);
  const back = "/admin/orders" + (params.size ? `?${params}` : "");

  const statusLabel = (s: OrderStatus) =>
    s === "pending_payment" ? a.pendingAny : t.orders.status[s as keyof typeof t.orders.status];
  const select = "mt-1 w-full rounded-xl border border-line bg-bg px-3 py-2.5 font-bold";

  return (
    <div>
      <Flash ok={sp.ok} error={sp.error} messages={t.admin.msg} errors={t.admin.err} />

      <h2 className="mt-8 text-2xl font-black">{a.title}</h2>

      <form method="get" className="mt-4 grid gap-3 rounded-2xl border border-line bg-surface p-4 sm:grid-cols-4 sm:items-end">
        <label className="text-sm font-bold">
          {a.filterStatus}
          <select name="status" defaultValue={status} className={select}>
            <option value="">{a.all}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusLabel(s)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-bold">
          {a.filterDelivery}
          <select name="delivery" defaultValue={delivery} className={select}>
            <option value="">{a.all}</option>
            <option value="pickup">{t.orders.deliveries.pickup}</option>
            <option value="boxnow">{t.orders.deliveries.boxnow}</option>
          </select>
        </label>
        <label className="text-sm font-bold">
          {a.filterPickup}
          <select name="pickup" defaultValue={pickup} className={select}>
            <option value="">{a.all}</option>
            {(people ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex gap-2">
          <button type="submit" className="flex-1 rounded-full bg-green px-5 py-2.5 font-extrabold text-on-green hover:bg-green-hover">
            {a.apply}
          </button>
          {params.size > 0 && (
            <a href="/admin/orders" className="rounded-full border border-line px-4 py-2.5 font-bold hover:bg-surface-2">
              {a.reset}
            </a>
          )}
        </div>
      </form>

      <p className="mt-4 text-sm font-bold text-muted">
        {a.showing.replace("{n}", String(orders.length))}
        {orders.length === LIMIT && ` ${a.limited}`}
      </p>

      {orders.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-line bg-surface p-5 text-center font-bold">{a.none}</p>
      ) : (
        <ul className="mt-3 grid gap-4 lg:grid-cols-2">
          {orders.map((o) => {
            const next = nextStatuses(o.status, o.delivery_type);
            return (
              <li key={o.id} className="flex flex-col rounded-2xl border border-line bg-surface p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-lg font-black">#{o.order_number}</p>
                  <OrderStatusBadge
                    order={{ status: o.status, paymentMethod: o.payment_method, deliveryType: o.delivery_type }}
                    labels={t.orders.status}
                  />
                </div>
                <p className="mt-1 font-bold">{o.customer_name || o.profiles?.full_name || "—"}</p>
                <p className="break-all text-sm text-muted">
                  {o.profiles?.email}
                  {o.customer_phone && ` · ${o.customer_phone}`}
                </p>
                <p className="mt-2">
                  {o.order_items
                    .map((i) => `${i.quantity} × ${i.pack_name}${i.is_preorder ? ` (${t.orders.preorder})` : ""}`)
                    .join(", ")}
                </p>
                <p className="mt-1 text-sm">
                  <b>{t.orders.deliveries[o.delivery_type]}</b>
                  {o.delivery_type === "pickup" && o.pickup_people && ` · ${o.pickup_people.name}`}
                  {o.delivery_type === "boxnow" && o.boxnow_locker && ` · ${o.boxnow_locker}`}
                  {" · "}
                  {t.orders.methods[o.payment_method]} · <b>{formatPrice(o.total_cents, locale)}</b>
                </p>
                <p className="text-xs text-muted">
                  {t.admin.ordered} {formatDate(o.created_at, locale)}
                  {o.paid_at && ` · ${a.paidOn} ${formatDate(o.paid_at, locale)}`}
                </p>
                {o.admin_note && <p className="mt-1 text-xs italic text-muted">{o.admin_note}</p>}

                {next.length > 0 && (
                  <div className="mt-auto flex flex-wrap gap-2 pt-4">
                    {next.map((s) => (
                      <form key={s} action={changeOrderStatus}>
                        <input type="hidden" name="order_id" value={o.id} />
                        <input type="hidden" name="expected" value={o.status} />
                        <input type="hidden" name="status" value={s} />
                        <input type="hidden" name="back" value={back} />
                        <SubmitButton
                          label={a.actions[s as keyof typeof a.actions]}
                          pendingLabel={a.saving}
                          confirmText={s === "cancelled" ? a.cancelConfirm : undefined}
                          variant={s === "cancelled" ? "danger" : s === next[0] ? "primary" : "secondary"}
                          small
                          full={false}
                        />
                      </form>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
