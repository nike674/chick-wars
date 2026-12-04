import "server-only";
import { cache } from "react";
import { getCurrentUser } from "./auth";
import { createClient } from "./supabase/server";
import { hasSupabase } from "./supabase/env";

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Can the logged-in person use the trade board and chats? (The database decides.) */
export const getChatAccess = cache(async () => {
  const user = await getCurrentUser();
  if (!user || !hasSupabase) return { user, canChat: false, ready: true };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("can_chat", { p_user: user.id });
  // Missing function = 10-chat.sql wasn't run yet.
  if (error) console.error("can_chat:", error.message);
  return { user, canChat: data === true, ready: !error };
});

/** How many private chats have new messages for me. */
export const getUnreadChats = cache(async (): Promise<number> => {
  const { user, canChat } = await getChatAccess();
  if (!user || !canChat) return 0;
  const supabase = await createClient();
  const { data } = await supabase
    .from("conversations")
    .select("user_a, user_b, a_read_at, b_read_at, last_message_at")
    .or(`user_a.eq.${user.id},user_b.eq.${user.id}`)
    .order("last_message_at", { ascending: false })
    .limit(100);
  return (data ?? []).filter((c) =>
    c.user_a === user.id ? c.last_message_at > c.a_read_at : c.last_message_at > c.b_read_at,
  ).length;
});

export type Conversation = {
  id: string;
  user_a: string;
  user_b: string;
  name_a: string;
  name_b: string;
  a_read_at: string;
  b_read_at: string;
  last_message_at: string;
};

export function otherSide(c: Conversation, me: string) {
  return c.user_a === me ? { id: c.user_b, name: c.name_b } : { id: c.user_a, name: c.name_a };
}

export function isUnread(c: Conversation, me: string) {
  return c.user_a === me ? c.last_message_at > c.a_read_at : c.user_b === me ? c.last_message_at > c.b_read_at : false;
}
