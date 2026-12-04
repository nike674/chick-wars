"use server";

import { revalidatePath } from "next/cache";
import { UUID, backWith, requireAdminAction, safeBack } from "../guard";
import { createClient } from "@/lib/supabase/server";

export async function resolveReport(fd: FormData) {
  const back = safeBack(fd.get("back"), "/admin/chat");
  await requireAdminAction(back);
  const id = String(fd.get("report_id") ?? "");
  if (!UUID.test(id)) backWith(back, "error", "invalid");
  const supabase = await createClient();
  const { error } = await supabase.from("chat_reports").update({ resolved: true }).eq("id", id);
  if (error) backWith(back, "error", error.message);
  revalidatePath("/admin", "layout");
  backWith(back, "ok", "reportSolved");
}

/** Block or unblock someone from the trade board and chats. */
export async function setChatBlocked(fd: FormData) {
  const back = safeBack(fd.get("back"), "/admin/chat");
  const me = await requireAdminAction(back);
  const id = String(fd.get("profile_id") ?? "");
  const block = fd.get("block") === "1";
  if (!UUID.test(id)) backWith(back, "error", "invalid");
  if (id === me.id) backWith(back, "error", "notYourself");

  const supabase = await createClient();
  if (block) {
    const { data: target } = await supabase.from("profiles").select("role").eq("id", id).maybeSingle();
    if (target?.role === "owner") backWith(back, "error", "ownerProtected");
    const { error } = await supabase
      .from("chat_bans")
      .upsert({ profile_id: id, reason: `Blocked by ${me.email}` }, { onConflict: "profile_id" });
    if (error) backWith(back, "error", error.message.includes("chat_bans") ? "chatNotSetUp" : error.message);
  } else {
    const { error } = await supabase.from("chat_bans").delete().eq("profile_id", id);
    if (error) backWith(back, "error", error.message);
  }
  revalidatePath("/", "layout");
  backWith(back, "ok", block ? "chatBlocked" : "chatUnblocked");
}
