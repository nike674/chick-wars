import Link from "next/link";
import { notFound } from "next/navigation";
import ScrollDown from "./ScrollDown";
import { deleteItem, sendMessage } from "@/app/trade/actions";
import ChatRefresh from "@/components/chat/ChatRefresh";
import { ChatFlash, ChatLocked, SafetyNote } from "@/components/chat/ChatShell";
import ComposeForm from "@/components/chat/ComposeForm";
import ReportButton from "@/components/chat/ReportButton";
import { getT } from "@/i18n/server";
import { type Conversation, UUID, getChatAccess, otherSide } from "@/lib/chat";
import { createClient } from "@/lib/supabase/server";

type Message = { id: string; sender_id: string; sender_name: string; sender_is_admin: boolean; body: string; created_at: string };

export default async function ConversationPage({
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
  // Admins may open any chat to check it (read-only).
  if (!user || (!canChat && !user.isAdmin)) return <ChatLocked t={t} ready={ready} />;
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const { data: conv } = await supabase
    .from("conversations")
    .select("id, user_a, user_b, name_a, name_b, a_read_at, b_read_at, last_message_at")
    .eq("id", id)
    .maybeSingle();
  if (!conv) notFound();
  const c = conv as Conversation;
  const inChat = user.id === c.user_a || user.id === c.user_b;

  const [{ data }] = await Promise.all([
    supabase.from("messages").select("id, sender_id, sender_name, sender_is_admin, body, created_at").eq("conversation_id", id).order("created_at").limit(500),
    inChat ? supabase.rpc("mark_conversation_read", { p_id: id }) : Promise.resolve(null),
  ]);
  const messages = (data ?? []) as Message[];
  const title = inChat ? otherSide(c, user.id).name : `${c.name_a} ↔ ${c.name_b}`;
  const back = `/messages/${id}`;
  const time = new Intl.DateTimeFormat(locale === "bg" ? "bg-BG" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  return (
    <div className="mx-auto flex max-w-3xl flex-col px-4 py-6 sm:py-8">
      <ChatRefresh seconds={4} />
      <ScrollDown count={messages.length} />
      <Link href={inChat ? "/messages" : "/admin/chat"} className="font-bold text-green-text hover:underline">
        ← {inChat ? t.chat.messages : t.admin.tabs.chat}
      </Link>
      <h1 className="mt-2 text-2xl font-black sm:text-3xl">💬 {title}</h1>
      {!inChat && <p className="mt-2 rounded-xl bg-surface-2 px-4 py-2 text-sm font-bold">👀 {t.chat.adminViewing}</p>}
      <ChatFlash t={t} ok={sp.ok} error={sp.error} />
      <SafetyNote t={t} />

      <ul className="mt-5 space-y-2">
        {messages.length === 0 && <li className="py-6 text-center text-muted">{t.chat.sayHi}</li>}
        {messages.map((m) => {
          const own = m.sender_id === user.id;
          return (
            <li key={m.id} className={`flex flex-col ${own ? "items-end" : "items-start"}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${
                  own ? "rounded-br-md bg-green text-on-green" : "rounded-bl-md border border-line bg-surface"
                }`}
              >
                {!own && (
                  <p className="text-xs font-extrabold opacity-80">
                    {m.sender_name}
                    {m.sender_is_admin && ` · ${t.account.roles.admin}`}
                  </p>
                )}
                <p className="whitespace-pre-line break-words">{m.body}</p>
              </div>
              <div className="mt-0.5 flex items-center gap-3 px-1 text-[11px] text-muted">
                <span>{time.format(new Date(m.created_at))}</span>
                {(own || user.isAdmin) && (
                  <form action={deleteItem}>
                    <input type="hidden" name="kind" value="message" />
                    <input type="hidden" name="id" value={m.id} />
                    <input type="hidden" name="back" value={back} />
                    <button type="submit" className="font-bold hover:text-danger">
                      🗑 {t.chat.delete}
                    </button>
                  </form>
                )}
                {!own && inChat && <ReportButton kind="message" id={m.id} labels={t.chat} />}
              </div>
            </li>
          );
        })}
      </ul>
      <div id="chat-end" />

      {inChat && canChat && (
        <div className="sticky bottom-0 mt-4 border-t border-line bg-bg py-3">
          <ComposeForm
            action={sendMessage}
            hidden={{ conversation_id: id }}
            placeholder={t.chat.messagePlaceholder}
            labels={{ send: t.chat.send, sending: t.chat.sending }}
            errors={t.chat.errors}
            enterSends
          />
        </div>
      )}
    </div>
  );
}
