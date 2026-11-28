import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import OrderStatusBadge from "@/components/OrderStatusBadge";
import { getT } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { formatDate, formatPrice } from "@/lib/format";
import { getMyOrders } from "@/lib/orders";

export const metadata: Metadata = { title: "My orders" };

export default async function OrdersPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/orders");
  const { t, locale } = await getT();
  const orders = await getMyOrders(user.id, locale);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
      <h1 className="mb-6 text-3xl font-black sm:text-4xl">{t.orders.title}</h1>

      {orders.length === 0 ? (
        <div className="py-10 text-center">
          <p className="text-lg text-muted">{t.orders.empty}</p>
          <Link href="/shop" className="mt-5 inline-block rounded-full bg-green px-6 py-3 font-extrabold text-on-green">
            {t.cart.browse}
          </Link>
        </div>
      ) : (
        <ul className="space-y-4">
          {orders.map((o) => (
            <li key={o.id} className="relative rounded-3xl border border-line bg-surface p-5 shadow-sm transition hover:shadow-md">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-black">
                  <Link href={`/orders/${o.id}`} className="after:absolute after:inset-0 after:rounded-3xl">
                    {t.orders.order} #{o.orderNumber}
                  </Link>
                </h2>
                <OrderStatusBadge order={o} labels={t.orders.status} />
              </div>
              <p className="mt-1 text-sm text-muted">
                {t.orders.placedOn} {formatDate(o.createdAt, locale)} · {t.orders.deliveries[o.deliveryType]} ·{" "}
                {t.orders.methods[o.paymentMethod]}
              </p>
              <p className="mt-2">
                {o.items.map((i) => `${i.quantity} × ${i.packName}`).join(", ")}
              </p>
              <p className="mt-2 text-lg font-black">{formatPrice(o.totalCents, locale)}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
