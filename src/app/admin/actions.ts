"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient, hasAdminKey } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Approve an account (the database also checks that you're an admin). */
export async function approveUser(formData: FormData) {
  const me = await getCurrentUser();
  const id = String(formData.get("user_id") ?? "");
  if (!me?.isAdmin || !UUID.test(id)) return;
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ approved: true }).eq("id", id);
  if (error) console.error("approveUser:", error.message);
  revalidatePath("/admin");
}

/** Reject = delete a NOT-yet-approved customer account completely. */
export async function rejectUser(formData: FormData) {
  const me = await getCurrentUser();
  const id = String(formData.get("user_id") ?? "");
  if (!me?.isAdmin || !UUID.test(id) || !hasAdminKey) return;

  const admin = createAdminClient();
  const { data: p } = await admin.from("profiles").select("role, approved").eq("id", id).maybeSingle();
  // Never delete admins, the Owner, approved customers, or anyone with orders this way.
  if (!p || p.role !== "customer" || p.approved) return;
  const { count } = await admin.from("orders").select("id", { count: "exact", head: true }).eq("user_id", id);
  if (count) return;

  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) console.error("rejectUser:", error.message);
  revalidatePath("/admin");
}
