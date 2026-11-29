"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Both actions use the admin's own login: the database (RLS) also checks
// that only admins can change orders.

/** Approve → the order moves on to "pending payment". */
export async function approveOrder(formData: FormData) {
  const me = await getCurrentUser();
  const id = String(formData.get("order_id") ?? "");
  if (!me?.isAdmin || !UUID.test(id)) return;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .update({ status: "pending_payment" })
    .eq("id", id)
    .eq("status", "awaiting_approval")
    .select("id");
  if (error) {
    console.error("approveOrder:", error.message);
    redirect(`/admin?error=${encodeURIComponent(error.message.slice(0, 200))}`);
  }
  if (!data?.length) redirect(`/admin?error=${encodeURIComponent("No order was changed (0 rows). Is your account an admin, and is the order still waiting?")}`);
  revalidatePath("/admin");
  redirect("/admin?ok=approved");
}

/** Reject → the order is cancelled and its packs go back on sale. */
export async function rejectOrder(formData: FormData) {
  const me = await getCurrentUser();
  const id = String(formData.get("order_id") ?? "");
  if (!me?.isAdmin || !UUID.test(id)) return;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .update({ status: "cancelled", admin_note: `Rejected by ${me.email}` })
    .eq("id", id)
    .eq("status", "awaiting_approval")
    .select("id");
  if (error) {
    console.error("rejectOrder:", error.message);
    redirect(`/admin?error=${encodeURIComponent(error.message.slice(0, 200))}`);
  }
  if (!data?.length) redirect(`/admin?error=${encodeURIComponent("No order was changed (0 rows).")}`);
  revalidatePath("/admin");
  redirect("/admin?ok=rejected");
}
