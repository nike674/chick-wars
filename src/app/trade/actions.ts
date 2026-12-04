"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { UUID } from "@/lib/chat";
import { notifyAdminsText } from "@/lib/notify";
import { createClient } from "@/lib/supabase/server";

/** Only go back to our own trade/messages pages. */
function back(value: FormDataEntryValue | null, fallback: string) {
  const v = String(value ?? "");
  return /^\/(trade|messages|admin)(\/|$|\?)/.test(v) ? v : fallback;
}

function go(path: string, kind: "ok" | "error", value: string): never {
  const url = new URL(path, "http://x");
  url.searchParams.delete("ok");
  url.searchParams.delete("error");
  url.searchParams.set(kind, value.slice(0, 200));
  redirect(url.pathname + url.search + (kind === "error" ? "" : url.hash));
}

/** Turn database messages into short keys the page can translate. */
function errorKey(message: string) {
  if (message.includes("not unlocked")) return "locked";
  if (message.includes("Too many")) return "tooMany";
  if (message.includes("closed")) return "closed";
  if (message.includes("can't receive")) return "cantReceive";
  if (message.includes("yourself")) return "yourself";
  if (message.includes("Could not find") || message.includes("does not exist")) return "notSetUp";
  return "generic";
}

const text = (fd: FormData, name: string, max: number) => String(fd.get(name) ?? "").trim().slice(0, max);

export type FormState = { error?: string; ok?: number };

export async function createPost(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await getCurrentUser();
  if (!me) return { error: "locked" };
  const title = text(fd, "title", 80);
  if (!title) return { error: "empty" };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("trade_posts")
    .insert({ author_id: me.id, title, have: text(fd, "have", 300), want: text(fd, "want", 300), body: text(fd, "body", 1000) })
    .select("id")
    .single();
  if (error) {
    console.error("createPost:", error.message);
    return { error: errorKey(error.message) };
  }
  revalidatePath("/trade");
  redirect(`/trade/${data.id}`);
}

export async function replyToPost(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await getCurrentUser();
  if (!me) return { error: "locked" };
  const postId = String(fd.get("post_id") ?? "");
  const body = text(fd, "body", 1000);
  if (!UUID.test(postId)) return { error: "generic" };
  if (!body) return { error: "empty" };
  const supabase = await createClient();
  const { error } = await supabase.from("trade_replies").insert({ post_id: postId, author_id: me.id, body });
  if (error) {
    console.error("replyToPost:", error.message);
    return { error: errorKey(error.message) };
  }
  revalidatePath(`/trade/${postId}`);
  return { ok: Date.now() };
}

export async function sendMessage(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await getCurrentUser();
  if (!me) return { error: "locked" };
  const id = String(fd.get("conversation_id") ?? "");
  const body = text(fd, "body", 1000);
  if (!UUID.test(id)) return { error: "generic" };
  if (!body) return { error: "empty" };
  const supabase = await createClient();
  const { error } = await supabase.from("messages").insert({ conversation_id: id, sender_id: me.id, body });
  if (error) {
    console.error("sendMessage:", error.message);
    return { error: errorKey(error.message) };
  }
  revalidatePath(`/messages/${id}`);
  return { ok: Date.now() };
}

/** "💬 Message" button on a trade post or reply. */
export async function startChat(fd: FormData) {
  const other = String(fd.get("user_id") ?? "");
  const from = back(fd.get("back"), "/trade");
  if (!UUID.test(other)) go(from, "error", "generic");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("start_conversation", { p_other: other });
  if (error) go(from, "error", errorKey(error.message));
  redirect(`/messages/${data}`);
}

export async function setPostClosed(fd: FormData) {
  const id = String(fd.get("post_id") ?? "");
  const closed = fd.get("closed") === "1";
  if (!UUID.test(id)) go("/trade", "error", "generic");
  const supabase = await createClient();
  const { data, error } = await supabase.from("trade_posts").update({ closed }).eq("id", id).select("id");
  if (error || !data?.length) go(`/trade/${id}`, "error", error ? errorKey(error.message) : "generic");
  revalidatePath("/trade", "layout");
  go(`/trade/${id}`, "ok", closed ? "closed" : "reopened");
}

/** Delete a post, reply or message (your own – admins can delete anything). */
export async function deleteItem(fd: FormData) {
  const kind = String(fd.get("kind") ?? "");
  const id = String(fd.get("id") ?? "");
  const from = back(fd.get("back"), "/trade");
  const table = { post: "trade_posts", reply: "trade_replies", message: "messages" }[kind];
  if (!table || !UUID.test(id)) go(from, "error", "generic");
  const supabase = await createClient();
  const { data, error } = await supabase.from(table).delete().eq("id", id).select("id");
  if (error || !data?.length) go(from, "error", "generic");
  revalidatePath("/trade", "layout");
  revalidatePath("/messages", "layout");
  go(kind === "post" && from.startsWith("/trade/") ? "/trade" : from, "ok", "deleted");
}

/** Report button. Admins get a phone notification. */
export async function report(kind: string, id: string, reason: string): Promise<{ ok: boolean }> {
  const me = await getCurrentUser();
  if (!me || !["post", "reply", "message"].includes(kind) || !UUID.test(id)) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.rpc("report_chat", { p_kind: kind, p_target: id, p_reason: reason.slice(0, 300) });
  if (error) {
    console.error("report:", error.message);
    return { ok: false };
  }
  after(() =>
    notifyAdminsText(
      { en: "🚩 Chat report", bg: "🚩 Сигнал в чата" },
      {
        en: `Someone reported a ${kind}${reason ? `: "${reason.slice(0, 80)}"` : ""}. Tap to check.`,
        bg: `Някой подаде сигнал${reason ? `: „${reason.slice(0, 80)}“` : ""}. Натиснете, за да проверите.`,
      },
      "/admin/chat",
    ),
  );
  return { ok: true };
}
