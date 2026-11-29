"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Changes an order's status through the database function admin_set_order_status,
 * which checks you're an admin and explains any problem.
 */
async function setStatus(formData: FormData, status: string, ok: string, note?: string) {
  const me = await getCurrentUser();
  const id = String(formData.get("order_id") ?? "");
  if (!me?.isAdmin) redirect("/admin?error=" + encodeURIComponent("Only admins can do this."));
  if (!UUID.test(id)) redirect("/admin?error=" + encodeURIComponent("Invalid order."));

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_order_status", {
    p_order_id: id,
    p_status: status,
    p_expected: "awaiting_approval",
    p_note: note ?? null,
  });
  // Pressed twice? If it's already in the wanted status, that's a success.
  if (error && error.message.includes(`already "${status}"`)) {
    revalidatePath("/admin");
    redirect(`/admin?ok=${ok}`);
  }
  if (error) {
    console.error("admin_set_order_status:", error.message);
    const msg = error.message.includes("Could not find the function")
      ? "The database is missing the admin function – run supabase/07-admin-order-status.sql in the Supabase SQL Editor."
      : error.message;
    redirect("/admin?error=" + encodeURIComponent(msg.slice(0, 300)));
  }
  revalidatePath("/admin");
  redirect(`/admin?ok=${ok}`);
}

/** Approve → the order moves on to "pending payment". */
export async function approveOrder(formData: FormData) {
  await setStatus(formData, "pending_payment", "approved");
}

/** Reject → the order is cancelled and its packs go back on sale. */
export async function rejectOrder(formData: FormData) {
  const me = await getCurrentUser();
  await setStatus(formData, "cancelled", "rejected", `Rejected by ${me?.email ?? "admin"}`);
}
