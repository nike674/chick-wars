import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import AutoRefresh from "./AutoRefresh";
import { cancelMyOrder, payNow } from "./actions";
import CancelButton from "./CancelButton";
import OrderStatusBadge from "@/components/OrderStatusBadge";
import { getT } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { formatDate, formatPrice } from "@/lib/format";
import { getMyOrder } from "@/lib/orders";

export const metadata: Metadata = { title: "Order" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ placed?: string; paid?: string; payment?: string; cancel?: string }>;
};

export default async function OrderPage({ params, searchParams }: Props) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/orders/${id}`);
  const { t, locale } = await getT();
  const order = await getMyOrder(user.id, id, locale);
  if (!order) notFound();

  const awaitingCard = order.status === "pending_payment" && order.paymentMethod === "card";
  const justPaid = sp.paid === "1";

  let banner: { text: string; tone: "good" | "info" | "warn" } | null = null;
  if (sp.cancel === "done" && order.status === "cancelled") banner = { text: t.orders.cancelledMsg, tone: "info" };
  else if (sp.cancel === "failed") banner = { text: t.orders.cancelFailed, tone: "warn" };
  else if (justPaid && order.status === "paid") banner = { text: t.orders.paidThanks, tone: "good" };
  else if (justPaid && awaitingCard) banner = { text: t.orders.confirming, tone: "info" };
  else if (sp.placed === "1") banner = { text: t.orders.thanksApproval, tone: "good" };
  else if ((sp.payment === "cancelled" || sp.payment === "error") && awaitingCard) banner = { text: t.orders.payCancelled, tone: "warn" };

  const tone = {
    good: "border-green/40 bg-green/10 text-green-text",
    info: "border-line bg-yellow-soft text-text",
    warn: "border-danger/40 bg-danger/10 text-danger",
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
      {justPaid && awaitingCard && <AutoRefresh />}
      <Link href="/orders" className="font-bold text-muted hover:text-text">
        ‹ {t.orders.back}
      </Link>

      {banner && (
        <p role="status" className={`mt-4 rounded-2xl border px-5 py-4 font-bold ${tone[banner.tone]}`}>
          {banner.text}
        </p>
      )}

      <div className="mt-4 rounded-3xl border border-line bg-surface p-5 shadow-sm sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-black sm:text-3xl">
            {t.orders.order} #{order.orderNumber}
          </h1>
          <OrderStatusBadge order={order} labels={t.orders.status} />
        </div>
        <p className="mt-1 text-muted">
          {t.orders.placedOn} {formatDate(order.createdAt, locale)}
        </p>

        <ul className="mt-6 divide-y divide-line border-y border-line">
          {order.items.map((i, n) => (
            <li key={n} className="flex justify-between gap-3 py-3">
              <span>
                {i.quantity} ×{" "}
                {i.slug ? (
                  <Link href={`/shop/${i.slug}`} className="font-bold hover:underline">
                    {i.packName}
                  </Link>
                ) : (
                  <b>{i.packName}</b>
                )}
                {i.isPreorder && <span className="ml-2 text-xs font-extrabold text-orange-text">({t.orders.preorder})</span>}
              </span>
              <span className="shrink-0 font-bold">{formatPrice(i.unitPriceCents * i.quantity, locale)}</span>
            </li>
          ))}
        </ul>

        <dl className="mt-4 space-y-1">
          <div className="flex justify-between">
            <dt className="text-muted">{t.orders.subtotal}</dt>
            <dd className="font-bold">{formatPrice(order.subtotalCents, locale)}</dd>
          </div>
          {order.deliveryFeeCents > 0 && (
            <div className="flex justify-between">
              <dt className="text-muted">{t.orders.deliveryFee}</dt>
              <dd className="font-bold">{formatPrice(order.deliveryFeeCents, locale)}</dd>
            </div>
          )}
          <div className="flex justify-between pt-1 text-xl">
            <dt className="font-black">{t.orders.total}</dt>
            <dd className="font-black">{formatPrice(order.totalCents, locale)}</dd>
          </div>
        </dl>

        <dl className="mt-6 grid gap-4 rounded-2xl bg-surface-2 p-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm font-bold text-muted">{t.orders.delivery}</dt>
            <dd className="font-bold">
              {t.orders.deliveries[order.deliveryType]}
              {order.deliveryType === "pickup" && order.pickupPerson && (
                <span className="block font-normal">
                  {t.orders.pickupFrom}: {order.pickupPerson}
                </span>
              )}
              {order.deliveryType === "boxnow" && order.boxnowLocker && (
                <span className="block break-words font-normal">{order.boxnowLocker}</span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-sm font-bold text-muted">{t.orders.payment}</dt>
            <dd className="font-bold">{t.orders.methods[order.paymentMethod]}</dd>
          </div>
        </dl>

        {order.status === "pending_payment" && order.paymentMethod === "cash" && (
          <p className="mt-5 font-bold text-orange-text">{t.orders.cashNote}</p>
        )}

        {awaitingCard && !justPaid && (
          <form action={payNow} className="mt-6">
            <input type="hidden" name="order_id" value={order.id} />
            <p className="mb-3 text-sm text-muted">{t.orders.awaitingCard}</p>
            <button className="w-full rounded-full bg-green py-3.5 text-lg font-extrabold text-on-green hover:bg-green-hover sm:w-auto sm:px-8">
              {t.orders.payNow} · {formatPrice(order.totalCents, locale)}
            </button>
          </form>
        )}

        {order.status === "awaiting_approval" && (
          <p className="mt-5 rounded-2xl bg-yellow-soft px-4 py-3 font-bold">⏳ {t.orders.awaitingApprovalNote}</p>
        )}

        {/* Customers can cancel while the order waits for approval or payment */}
        {(order.status === "awaiting_approval" || order.status === "pending_payment") && (
          <form action={cancelMyOrder} className="mt-6 border-t border-line pt-6">
            <input type="hidden" name="order_id" value={order.id} />
            <CancelButton label={t.orders.cancel} confirmText={t.orders.cancelConfirm} pendingLabel={t.orders.cancelling} />
          </form>
        )}
        {["paid", "ready", "sent"].includes(order.status) && (
          <p className="mt-6 border-t border-line pt-6 text-sm text-muted">{t.orders.cancelPaidNote}</p>
        )}
      </div>
    </div>
  );
}
