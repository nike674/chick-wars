import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteItem, replyToPost, setPostClosed, startChat } from "../actions";
import SubmitButton from "@/app/admin/SubmitButton";
import ChatRefresh from "@/components/chat/ChatRefresh";
import { ChatFlash, ChatLocked, NameTag, SafetyNote } from "@/components/chat/ChatShell";
import ComposeForm from "@/components/chat/ComposeForm";
import ReportButton from "@/components/chat/ReportButton";
import { getT } from "@/i18n/server";
import { UUID, getChatAccess } from "@/lib/chat";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type Reply = { id: string; author_id: string; author_name: string; author_is_admin: boolean; body: string; created_at: string };

function time(iso: string, locale: "en" | "bg") {
  return new Intl.DateTimeFormat(locale === "bg" ? "bg-BG" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

export default async function TradePostPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const { t, locale } = await getT();
  const { user, canChat, ready } = await getChatAccess();
  if (!user || !canChat) return <ChatLocked t={t} ready={ready} />;
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const { data: post } = await supabase
    .from("trade_posts")
    .select("id, author_id, author_name, author_is_admin, title, have, want, body, closed, created_at, trade_replies(id, author_id, author_name, author_is_admin, body, created_at)")
    .eq("id", id)
    .maybeSingle();
  if (!post) notFound();
  const replies = ((post.trade_replies ?? []) as Reply[]).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const mine = post.author_id === user.id;
  const back = `/trade/${id}`;
  const c = t.chat;

  const messageButton = (userId: string) =>
    userId !== user.id && (
      <form action={startChat} className="inline">
        <input type="hidden" name="user_id" value={userId} />
        <input type="hidden" name="back" value={back} />
        <button type="submit" className="text-xs font-bold text-green-text hover:underline">
          💬 {c.messagePrivately}
        </button>
      </form>
    );
  const deleteButton = (kind: "post" | "reply", itemId: string, authorId: string) =>
    (authorId === user.id || user.isAdmin) && (
      <form action={deleteItem} className="inline">
        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="id" value={itemId} />
        <input type="hidden" name="back" value={back} />
        <SubmitButton label={`🗑 ${c.delete}`} pendingLabel="…" confirmText={c.deleteConfirm} variant="danger" small full={false} />
      </form>
    );

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:py-10">
      <ChatRefresh seconds={8} />
      <Link href="/trade" className="font-bold text-green-text hover:underline">
        ← {c.board}
      </Link>
      <ChatFlash t={t} ok={sp.ok} error={sp.error} />

      <article className="mt-4 rounded-2xl border border-line bg-surface p-4 sm:p-6">
        <h1 className="text-2xl font-black sm:text-3xl">
          {post.closed && "🔒 "}
          {post.title}
        </h1>
        <p className="mt-1 text-sm text-muted">
          <NameTag name={post.author_name} admin={post.author_is_admin} t={t} /> · {formatDate(post.created_at, locale)}
          {post.closed && ` · ${c.closedLabel}`}
        </p>
        {post.have && (
          <p className="mt-4">
            <b>🎁 {c.have}:</b> <span className="whitespace-pre-line">{post.have}</span>
          </p>
        )}
        {post.want && (
          <p className="mt-2">
            <b>🔍 {c.want}:</b> <span className="whitespace-pre-line">{post.want}</span>
          </p>
        )}
        {post.body && <p className="mt-3 whitespace-pre-line">{post.body}</p>}

        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-3">
          {messageButton(post.author_id)}
          {(mine || user.isAdmin) && (
            <form action={setPostClosed}>
              <input type="hidden" name="post_id" value={post.id} />
              <input type="hidden" name="closed" value={post.closed ? "0" : "1"} />
              <SubmitButton label={post.closed ? c.reopen : `🔒 ${c.close}`} pendingLabel="…" variant="secondary" small full={false} />
            </form>
          )}
          {deleteButton("post", post.id, post.author_id)}
          {!mine && <ReportButton kind="post" id={post.id} labels={c} />}
        </div>
      </article>

      <h2 className="mt-8 text-xl font-black">
        {c.replies} ({replies.length})
      </h2>
      <ul className="mt-3 space-y-3">
        {replies.map((r) => (
          <li key={r.id} className={`rounded-2xl border border-line p-4 ${r.author_id === user.id ? "bg-yellow-soft dark:bg-surface-2" : "bg-surface"}`}>
            <p className="text-sm">
              <NameTag name={r.author_name} admin={r.author_is_admin} t={t} />{" "}
              <span className="text-muted">· {time(r.created_at, locale)}</span>
            </p>
            <p className="mt-1 whitespace-pre-line break-words">{r.body}</p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              {messageButton(r.author_id)}
              {deleteButton("reply", r.id, r.author_id)}
              {r.author_id !== user.id && <ReportButton kind="reply" id={r.id} labels={c} />}
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-5">
        {post.closed ? (
          <p className="rounded-2xl border border-line bg-surface p-4 text-center font-bold text-muted">🔒 {c.closedNoReplies}</p>
        ) : (
          <ComposeForm
            action={replyToPost}
            hidden={{ post_id: post.id }}
            placeholder={c.replyPlaceholder}
            labels={{ send: c.send, sending: c.sending }}
            errors={c.errors}
          />
        )}
      </div>
      <SafetyNote t={t} />
    </div>
  );
}
