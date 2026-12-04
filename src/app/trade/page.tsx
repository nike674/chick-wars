import type { Metadata } from "next";
import Link from "next/link";
import NewPostForm from "./NewPostForm";
import { ChatFlash, ChatHeader, ChatLocked, NameTag } from "@/components/chat/ChatShell";
import { getT } from "@/i18n/server";
import { getChatAccess, getUnreadChats } from "@/lib/chat";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Trade" };

type Post = {
  id: string;
  title: string;
  have: string;
  want: string;
  closed: boolean;
  author_name: string;
  author_is_admin: boolean;
  created_at: string;
  last_activity_at: string;
  trade_replies: { count: number }[];
};

export default async function TradePage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; show?: string }> }) {
  const sp = await searchParams;
  const { t, locale } = await getT();
  const { canChat, ready } = await getChatAccess();
  if (!canChat) return <ChatLocked t={t} ready={ready} />;

  const showClosed = sp.show === "all";
  const supabase = await createClient();
  let query = supabase
    .from("trade_posts")
    .select("id, title, have, want, closed, author_name, author_is_admin, created_at, last_activity_at, trade_replies(count)")
    .order("last_activity_at", { ascending: false })
    .limit(100);
  if (!showClosed) query = query.eq("closed", false);
  const [{ data }, unread] = await Promise.all([query, getUnreadChats()]);
  const posts = (data ?? []) as unknown as Post[];

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:py-10">
      <ChatHeader t={t} active="board" unread={unread} />
      <ChatFlash t={t} ok={sp.ok} error={sp.error} />

      <div className="mt-6">
        <NewPostForm labels={t.chat} errors={t.chat.errors} />
      </div>

      <div className="mt-8 flex items-center justify-between gap-2">
        <h2 className="text-2xl font-black">{t.chat.offers}</h2>
        <Link href={showClosed ? "/trade" : "/trade?show=all"} className="text-sm font-bold text-green-text hover:underline">
          {showClosed ? t.chat.hideClosed : t.chat.showClosed}
        </Link>
      </div>

      {posts.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-line bg-surface p-5 text-center font-bold">{t.chat.noPosts}</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {posts.map((p) => (
            <li key={p.id}>
              <Link
                href={`/trade/${p.id}`}
                className={`block rounded-2xl border border-line bg-surface p-4 transition hover:bg-surface-2 ${p.closed ? "opacity-60" : ""}`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-lg font-black">
                    {p.closed && `🔒 `}
                    {p.title}
                  </p>
                  <span className="text-sm font-bold text-muted">💬 {p.trade_replies[0]?.count ?? 0}</span>
                </div>
                {(p.have || p.want) && (
                  <p className="mt-1 text-sm">
                    {p.have && (
                      <>
                        <b>🎁 {t.chat.have}:</b> {p.have}{" "}
                      </>
                    )}
                    {p.want && (
                      <>
                        <b>🔍 {t.chat.want}:</b> {p.want}
                      </>
                    )}
                  </p>
                )}
                <p className="mt-2 text-xs text-muted">
                  <NameTag name={p.author_name} admin={p.author_is_admin} t={t} /> · {formatDate(p.created_at, locale)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
