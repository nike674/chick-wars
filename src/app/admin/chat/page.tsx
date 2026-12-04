import { requireAdminPage } from "../guard";
import Link from "next/link";
import { resolveReport, setChatBlocked } from "./actions";
import Flash from "../Flash";
import SubmitButton from "../SubmitButton";
import { getT } from "@/i18n/server";
import { createClient } from "@/lib/supabase/server";

type Person = { full_name: string | null; email: string } | null;
type Report = {
  id: string;
  kind: "post" | "reply" | "message";
  target_text: string;
  link: string;
  reason: string;
  created_at: string;
  target_author_id: string | null;
  reporter: Person;
  author: Person;
};

export default async function AdminChatPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  // Check FIRST, on every admin page (a check only in layout.tsx is not enough).
  await requireAdminPage("/admin/chat");
  const sp = await searchParams;
  const { t, locale } = await getT();
  const a = t.admin.chat;
  const supabase = await createClient();

  const [reportsRes, bansRes, chatsRes] = await Promise.all([
    supabase
      .from("chat_reports")
      .select(
        "id, kind, target_text, link, reason, created_at, target_author_id, reporter:profiles!chat_reports_reporter_id_fkey(full_name, email), author:profiles!chat_reports_target_author_id_fkey(full_name, email)",
      )
      .eq("resolved", false)
      .order("created_at", { ascending: false }),
    supabase.from("chat_bans").select("profile_id, reason, created_at, profiles(full_name, email)").order("created_at", { ascending: false }),
    supabase.from("conversations").select("id, name_a, name_b, last_message_at").order("last_message_at", { ascending: false }).limit(50),
  ]);
  if (reportsRes.error) {
    return (
      <div className="mt-8 max-w-3xl">
        <p className="rounded-2xl border border-danger/40 bg-danger/10 px-5 py-4 font-bold text-danger">⚠️ {t.admin.err.chatNotSetUp}</p>
      </div>
    );
  }
  const reports = (reportsRes.data ?? []) as unknown as Report[];
  const bans = (bansRes.data ?? []) as unknown as { profile_id: string; reason: string | null; profiles: Person }[];
  const chats = chatsRes.data ?? [];
  const when = new Intl.DateTimeFormat(locale === "bg" ? "bg-BG" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const who = (p: Person) => (p ? `${p.full_name || "—"} (${p.email})` : "—");

  return (
    <div className="max-w-3xl">
      <Flash ok={sp.ok} error={sp.error} messages={t.admin.msg} errors={t.admin.err} />

      <section className="mt-8">
        <h2 className="text-2xl font-black">🚩 {a.reports}</h2>
        <p className="mt-1 text-muted">{a.reportsIntro}</p>
        {reports.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-line bg-surface p-5 text-center font-bold">{a.noReports}</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {reports.map((r) => (
              <li key={r.id} className="rounded-2xl border border-danger/40 bg-surface p-4">
                <p className="text-xs font-bold uppercase text-muted">
                  {a.kinds[r.kind]} · {when.format(new Date(r.created_at))}
                </p>
                <p className="mt-2 whitespace-pre-line break-words rounded-xl bg-surface-2 p-3">{r.target_text.trim() || "—"}</p>
                <p className="mt-2 text-sm">
                  <b>{a.writtenBy}:</b> {who(r.author)}
                </p>
                <p className="text-sm">
                  <b>{a.reportedBy}:</b> {who(r.reporter)}
                  {r.reason && ` – „${r.reason}“`}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link href={r.link} className="rounded-full border border-line px-3.5 py-1.5 text-sm font-extrabold hover:bg-surface-2">
                    👀 {a.open}
                  </Link>
                  <form action={resolveReport}>
                    <input type="hidden" name="report_id" value={r.id} />
                    <SubmitButton label={`✓ ${a.solved}`} pendingLabel="…" small full={false} />
                  </form>
                  {r.target_author_id && (
                    <form action={setChatBlocked}>
                      <input type="hidden" name="profile_id" value={r.target_author_id} />
                      <input type="hidden" name="block" value="1" />
                      <SubmitButton label={`⛔ ${a.block}`} pendingLabel="…" confirmText={a.blockConfirm} variant="danger" small full={false} />
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-black">⛔ {a.blocked}</h2>
        {bans.length === 0 ? (
          <p className="mt-3 text-muted">{a.noBlocked}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {bans.map((b) => (
              <li key={b.profile_id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-4 py-2">
                <span className="break-all font-bold">{who(b.profiles)}</span>
                <form action={setChatBlocked}>
                  <input type="hidden" name="profile_id" value={b.profile_id} />
                  <input type="hidden" name="block" value="0" />
                  <SubmitButton label={a.unblock} pendingLabel="…" variant="secondary" small full={false} />
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-black">💬 {a.allChats}</h2>
        <p className="mt-1 text-muted">{a.allChatsIntro}</p>
        {chats.length === 0 ? (
          <p className="mt-3 text-muted">{a.noChats}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {chats.map((c) => (
              <li key={c.id}>
                <Link href={`/messages/${c.id}`} className="flex justify-between gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 hover:bg-surface-2">
                  <span className="font-bold">
                    {c.name_a} ↔ {c.name_b}
                  </span>
                  <span className="text-xs text-muted">{when.format(new Date(c.last_message_at))}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Link href="/trade" className="mt-4 inline-block font-bold text-green-text hover:underline">
          🔁 {a.openBoard} →
        </Link>
      </section>
    </div>
  );
}
