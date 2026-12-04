import type { Metadata } from "next";
import Link from "next/link";
import { ChatFlash, ChatHeader, ChatLocked } from "@/components/chat/ChatShell";
import { getT } from "@/i18n/server";
import { type Conversation, getChatAccess, getUnreadChats, isUnread, otherSide } from "@/lib/chat";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Messages" };

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const { t, locale } = await getT();
  const { user, canChat, ready } = await getChatAccess();
  if (!user || !canChat) return <ChatLocked t={t} ready={ready} />;

  const supabase = await createClient();
  // Only your own chats here (admins see all chats in Admin → Chat).
  const [{ data }, unread] = await Promise.all([
    supabase
      .from("conversations")
      .select("id, user_a, user_b, name_a, name_b, a_read_at, b_read_at, last_message_at")
      .or(`user_a.eq.${user.id},user_b.eq.${user.id}`)
      .order("last_message_at", { ascending: false })
      .limit(100),
    getUnreadChats(),
  ]);
  const chats = (data ?? []) as Conversation[];
  const when = new Intl.DateTimeFormat(locale === "bg" ? "bg-BG" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:py-10">
      <ChatHeader t={t} active="messages" unread={unread} />
      <ChatFlash t={t} ok={sp.ok} error={sp.error} />

      {chats.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-line bg-surface p-5 text-center font-bold">{t.chat.noChats}</p>
      ) : (
        <ul className="mt-6 space-y-2">
          {chats.map((c) => {
            const other = otherSide(c, user.id);
            const isNew = isUnread(c, user.id);
            return (
              <li key={c.id}>
                <Link
                  href={`/messages/${c.id}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4 transition hover:bg-surface-2"
                >
                  <span className="flex items-center gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-yellow-soft text-lg font-black text-text dark:bg-surface-2" aria-hidden>
                      {other.name.slice(0, 1)}
                    </span>
                    <span className={`text-lg ${isNew ? "font-black" : "font-bold"}`}>{other.name}</span>
                    {isNew && <span className="rounded-full bg-orange px-2 text-xs font-extrabold text-white dark:text-[#1f0f05]">{t.chat.new}</span>}
                  </span>
                  <span className="text-xs text-muted">{when.format(new Date(c.last_message_at))}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
