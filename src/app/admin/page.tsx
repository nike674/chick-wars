import { requireAdminPage } from "./guard";
import { approveOrder, rejectOrder } from "./actions";
import Flash from "./Flash";
import SubmitButton from "./SubmitButton";
import { getT } from "@/i18n/server";
import { formatDate, formatPrice } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type PendingOrder = {
  id: string;
  order_number: number;
  created_at: string;
  customer_name: string | null;
  customer_phone: string | null;
  delivery_type: "pickup" | "boxnow";
  payment_method: "card" | "cash";
  boxnow_locker: string | null;
  total_cents: number;
  pickup_people: { name: string } | null;
  profiles: { email: string; full_name: string | null } | null;
  order_items: { pack_name: string; quantity: number; is_preorder: boolean }[];
};

// The admin check happens in layout.tsx (and in every action).
export default async function AdminApprovePage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  // Check FIRST, on every admin page (a check only in layout.tsx is not enough).
  await requireAdminPage("/admin");
  const sp = await searchParams;
  const { t, locale } = await getT();

  const supabase = await createClient();
  const { data } = await supabase
    .from("orders")
    .select(
      "id, order_number, created_at, customer_name, customer_phone, delivery_type, payment_method, boxnow_locker, total_cents, pickup_people(name), profiles(email, full_name), order_items(pack_name, quantity, is_preorder)",
    )
    .eq("status", "awaiting_approval")
    .order("created_at", { ascending: true });
  const pending = (data ?? []) as unknown as PendingOrder[];

  return (
    <div className="max-w-3xl">
      <Flash ok={sp.ok} error={sp.error} messages={t.admin.msg} errors={t.admin.err} />

      <section className="mt-8" aria-labelledby="pending-title">
        <h2 id="pending-title" className="text-2xl font-black">
          {t.admin.pending}
        </h2>
        <p className="mt-1 text-muted">{t.admin.pendingIntro}</p>

        {pending.length === 0 ? (
          <p className="mt-6 rounded-2xl border border-line bg-surface p-5 text-center font-bold">{t.admin.noPending}</p>
        ) : (
          <ul className="mt-5 space-y-4">
            {pending.map((o) => (
              <li key={o.id} className="rounded-2xl border border-line bg-surface p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-lg font-black">
                    #{o.order_number} · {o.customer_name || o.profiles?.full_name || "—"}
                  </p>
                  <p className="text-lg font-black">{formatPrice(o.total_cents, locale)}</p>
                </div>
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
                  {t.orders.methods[o.payment_method]}
                </p>
                <p className="text-xs text-muted">
                  {t.admin.ordered} {formatDate(o.created_at, locale)}
                </p>
                <div className="mt-4 flex gap-2">
                  <form action={approveOrder} className="flex-1 sm:flex-none">
                    <input type="hidden" name="order_id" value={o.id} />
                    <SubmitButton label={`✓ ${t.admin.approve}`} pendingLabel={t.admin.approving} />
                  </form>
                  <form action={rejectOrder}>
                    <input type="hidden" name="order_id" value={o.id} />
                    <SubmitButton
                      label={t.admin.reject}
                      pendingLabel={t.admin.rejecting}
                      confirmText={t.admin.rejectConfirm}
                      variant="danger"
                    />
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
