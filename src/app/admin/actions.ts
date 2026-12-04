"use server";

import { revalidatePath } from "next/cache";
import { UUID, backWith, requireAdminAction, safeBack } from "./guard";
import { createClient } from "@/lib/supabase/server";

const STATUSES = ["awaiting_approval", "pending_payment", "paid", "ready", "sent", "completed", "cancelled"] as const;

/**
 * Changes an order's status through the database function admin_set_order_status,
 * which checks you're an admin and only changes the order if it is still in the
 * status you saw (so two admins can't clash).
 */
async function setStatus(back: string, id: string, status: string, expected: string, ok: string, note?: string) {
  await requireAdminAction(back);
  if (!UUID.test(id) || !STATUSES.includes(status as never) || !STATUSES.includes(expected as never)) {
    backWith(back, "error", "invalid");
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_order_status", {
    p_order_id: id,
    p_status: status,
    p_expected: expected,
    p_note: note ?? null,
  });
  // Pressed twice? If it's already in the wanted status, that's a success.
  if (error && !error.message.includes(`already "${status}"`)) {
    console.error("admin_set_order_status:", error.message);
    const msg = error.message.includes("Could not find the function")
      ? "The database is missing the admin function – run supabase/07-admin-order-status.sql in the Supabase SQL Editor."
      : error.message;
    backWith(back, "error", msg);
  }
  revalidatePath("/admin", "layout");
  revalidatePath("/orders", "layout");
  backWith(back, "ok", ok);
}

/** Approve → the order moves on to "pending payment". */
export async function approveOrder(formData: FormData) {
  await setStatus("/admin", String(formData.get("order_id") ?? ""), "pending_payment", "awaiting_approval", "approved");
}

/** Reject → the order is cancelled and its packs go back on sale. */
export async function rejectOrder(formData: FormData) {
  const me = await requireAdminAction("/admin");
  await setStatus(
    "/admin",
    String(formData.get("order_id") ?? ""),
    "cancelled",
    "awaiting_approval",
    "rejected",
    `Rejected by ${me.email}`,
  );
}

/** Any status change from the Orders page (paid, ready, sent, completed, cancelled). */
export async function changeOrderStatus(formData: FormData) {
  const me = await requireAdminAction("/admin/orders");
  const back = safeBack(formData.get("back"), "/admin/orders");
  const status = String(formData.get("status") ?? "");
  await setStatus(
    back,
    String(formData.get("order_id") ?? ""),
    status,
    String(formData.get("expected") ?? ""),
    "status",
    status === "cancelled" ? `Cancelled by ${me.email}` : undefined,
  );
}
