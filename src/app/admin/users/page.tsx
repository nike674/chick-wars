import { addTagToUser, createTag, deleteTag, removeTagFromUser, setRole } from "./actions";
import { setChatBlocked } from "../chat/actions";
import Flash from "../Flash";
import SubmitButton from "../SubmitButton";
import { requireAdminPage } from "../guard";
import { RoleBadge, TagBadge } from "@/components/RoleBadge";
import { getT } from "@/i18n/server";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Role } from "@/lib/types";

type Tag = { id: string; name: string; color: string };
type Profile = {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  role: Role;
  created_at: string;
  profile_tags: { tags: Tag | null }[];
};

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; ok?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const me = await requireAdminPage("/admin/users");
  const { t, locale } = await getT();
  const a = t.admin.users;

  // Only letters, numbers, spaces, @ . - _ are used for searching.
  const q = (sp.q ?? "").replace(/[^\p{L}\p{N}@.\-_ ]/gu, "").trim().slice(0, 60);
  const back = "/admin/users" + (q ? `?q=${encodeURIComponent(q)}` : "");

  const supabase = await createClient();
  let query = supabase
    .from("profiles")
    .select("id, email, full_name, phone, role, created_at, profile_tags(tags(id, name, color))")
    .order("role", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(300);
  if (q) query = query.or(`email.ilike.%${q}%,full_name.ilike.%${q}%`);
  const [{ data, error }, { data: tagRows }, { data: banRows }] = await Promise.all([
    query,
    supabase.from("tags").select("id, name, color").order("name"),
    supabase.from("chat_bans").select("profile_id"),
  ]);
  const blocked = new Set((banRows ?? []).map((b) => b.profile_id as string));
  if (error) console.error("Admin users:", error.message);
  const users = (data ?? []) as unknown as Profile[];
  const tags = (tagRows ?? []) as Tag[];
  const input = "mt-1 w-full rounded-xl border border-line bg-bg px-3 py-2.5";

  return (
    <div>
      <Flash ok={sp.ok} error={sp.error} messages={t.admin.msg} errors={t.admin.err} />

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_300px]">
        <section>
          <h2 className="text-2xl font-black">{a.title}</h2>
          <form method="get" className="mt-4 flex gap-2">
            <input name="q" defaultValue={q} placeholder={a.search} aria-label={a.search} className={`${input} mt-0 flex-1`} />
            <button type="submit" className="rounded-full bg-green px-5 font-extrabold text-on-green hover:bg-green-hover">
              {a.searchBtn}
            </button>
          </form>
          <p className="mt-3 text-sm font-bold text-muted">{a.count.replace("{n}", String(users.length))}</p>

          {users.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-line bg-surface p-5 text-center font-bold">{a.none}</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {users.map((u) => {
                const userTags = u.profile_tags.map((pt) => pt.tags).filter((x): x is Tag => Boolean(x));
                const missing = tags.filter((tg) => !userTags.some((ut) => ut.id === tg.id));
                const isMe = u.id === me.id;
                return (
                  <li key={u.id} className="rounded-2xl border border-line bg-surface p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-lg font-black">{u.full_name || "—"}</p>
                      {isMe && <span className="text-sm font-bold text-muted">({a.you})</span>}
                      <RoleBadge role={u.role} label={t.account.roles[u.role]} />
                      {blocked.has(u.id) && (
                        <span className="rounded-full bg-danger/15 px-2.5 py-0.5 text-xs font-extrabold text-danger">⛔ {a.chatBlocked}</span>
                      )}
                    </div>
                    <p className="break-all text-sm text-muted">
                      {u.email}
                      {u.phone && ` · ${u.phone}`} · {a.joined} {formatDate(u.created_at, locale)}
                    </p>

                    {/* Tags with a small × to remove */}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {userTags.map((tg) => (
                        <form key={tg.id} action={removeTagFromUser} className="inline-flex">
                          <input type="hidden" name="profile_id" value={u.id} />
                          <input type="hidden" name="tag_id" value={tg.id} />
                          <input type="hidden" name="back" value={back} />
                          <button
                            type="submit"
                            title={`${a.removeTag}: ${tg.name}`}
                            aria-label={`${a.removeTag}: ${tg.name}`}
                            className="group inline-flex items-center rounded-full hover:opacity-80"
                          >
                            <TagBadge name={tg.name} color={tg.color} />
                            <span className="-ml-1 px-1 font-black text-muted group-hover:text-danger">×</span>
                          </button>
                        </form>
                      ))}
                      {missing.length > 0 && (
                        <form action={addTagToUser} className="inline-flex items-center gap-1">
                          <input type="hidden" name="profile_id" value={u.id} />
                          <input type="hidden" name="back" value={back} />
                          <select
                            name="tag_id"
                            aria-label={a.addTag}
                            defaultValue=""
                            className="rounded-full border border-line bg-bg px-3 py-1 text-sm font-bold"
                          >
                            <option value="" disabled>
                              {a.addTag}…
                            </option>
                            {missing.map((tg) => (
                              <option key={tg.id} value={tg.id}>
                                {tg.name}
                              </option>
                            ))}
                          </select>
                          <SubmitButton label="＋" pendingLabel="…" variant="secondary" small full={false} />
                        </form>
                      )}
                    </div>

                    {/* Admin rights + chat block */}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {u.role === "owner" ? (
                        <p className="text-sm font-bold text-muted">🔒 {a.ownerProtected}</p>
                      ) : isMe ? null : (
                        <form action={setRole}>
                          <input type="hidden" name="profile_id" value={u.id} />
                          <input type="hidden" name="back" value={back} />
                          <input type="hidden" name="role" value={u.role === "admin" ? "customer" : "admin"} />
                          <SubmitButton
                            label={u.role === "admin" ? a.removeAdmin : a.makeAdmin}
                            pendingLabel="…"
                            confirmText={(u.role === "admin" ? a.removeAdminConfirm : a.makeAdminConfirm).replace(
                              "{name}",
                              u.full_name || u.email,
                            )}
                            variant={u.role === "admin" ? "danger" : "secondary"}
                            small
                            full={false}
                          />
                        </form>
                      )}
                      {u.role !== "owner" && !isMe && (
                        <form action={setChatBlocked}>
                          <input type="hidden" name="profile_id" value={u.id} />
                          <input type="hidden" name="back" value={back} />
                          <input type="hidden" name="block" value={blocked.has(u.id) ? "0" : "1"} />
                          <SubmitButton
                            label={blocked.has(u.id) ? a.unblockChat : `⛔ ${a.blockChat}`}
                            pendingLabel="…"
                            confirmText={blocked.has(u.id) ? undefined : t.admin.chat.blockConfirm}
                            variant={blocked.has(u.id) ? "secondary" : "danger"}
                            small
                            full={false}
                          />
                        </form>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <aside>
          <h2 className="text-2xl font-black">🏷️ {a.tagsTitle}</h2>
          <p className="mt-1 text-sm text-muted">{a.tagsIntro}</p>
          <ul className="mt-4 space-y-2">
            {tags.map((tg) => (
              <li key={tg.id} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2">
                <TagBadge name={tg.name} color={tg.color} />
                <form action={deleteTag}>
                  <input type="hidden" name="tag_id" value={tg.id} />
                  <input type="hidden" name="back" value={back} />
                  <SubmitButton
                    label={a.deleteTag}
                    pendingLabel="…"
                    confirmText={a.deleteTagConfirm.replace("{name}", tg.name)}
                    variant="danger"
                    small
                    full={false}
                  />
                </form>
              </li>
            ))}
          </ul>
          <form action={createTag} className="mt-4 space-y-3 rounded-2xl border border-dashed border-line p-4">
            <input type="hidden" name="back" value={back} />
            <label className="block text-sm font-bold">
              {a.tagName}
              <input name="name" required maxLength={24} placeholder="Worker" className={input} />
            </label>
            <label className="block text-sm font-bold">
              {a.tagColor}
              <input name="color" type="color" defaultValue="#e07b3c" className="mt-1 h-11 w-full cursor-pointer rounded-xl border border-line bg-bg p-1" />
            </label>
            <SubmitButton label={`＋ ${a.createTag}`} pendingLabel="…" />
          </form>
        </aside>
      </div>
    </div>
  );
}
