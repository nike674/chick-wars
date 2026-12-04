import type { OrderStatus } from "@/lib/orders";

/**
 * Which buttons an admin sees for each order status.
 *  Cash pickup:  approve → ready for pickup → completed (cash paid at pickup)
 *  Card/Revolut: approve → paid → ready / sent → completed
 * "Ready" is only for pickup orders and "Sent" only for Box Now orders.
 */
export function nextStatuses(status: OrderStatus, delivery: "pickup" | "boxnow"): OrderStatus[] {
  const handover: OrderStatus = delivery === "pickup" ? "ready" : "sent";
  switch (status) {
    case "awaiting_approval":
      return ["pending_payment", "cancelled"];
    case "pending_payment":
      return ["paid", handover, "completed", "cancelled"];
    case "paid":
      return [handover, "completed", "cancelled"];
    case "ready":
    case "sent":
      return ["completed", "cancelled"];
    default:
      return [];
  }
}
