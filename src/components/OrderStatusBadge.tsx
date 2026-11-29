import type { Order } from "@/lib/orders";
import { statusKey } from "@/lib/orders";

const styles: Record<string, string> = {
  awaiting_approval: "bg-surface-2 text-text ring-2 ring-yellow",
  pending_cash: "bg-yellow text-[#2a2418]",
  pending_card: "bg-yellow text-[#2a2418]",
  paid: "bg-green text-on-green",
  ready: "bg-orange text-white dark:text-[#1f0f05]",
  sent: "bg-orange text-white dark:text-[#1f0f05]",
  completed: "bg-surface-2 text-text ring-1 ring-line",
  cancelled: "bg-danger/15 text-danger ring-1 ring-danger/40",
};

export default function OrderStatusBadge({
  order,
  labels,
}: {
  order: Pick<Order, "status" | "paymentMethod" | "deliveryType">;
  labels: Record<string, string>;
}) {
  // "Ready / Sent" depends on delivery: pickup → ready, Box Now → sent.
  const key = statusKey(order);
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-wide ${styles[key]}`}>
      {labels[key]}
    </span>
  );
}
