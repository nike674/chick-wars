import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { approveUser, rejectUser } from "./actions";
import RejectButton from "./RejectButton";
import { getT } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Admin" };

// Checked on the server: non-admins get a "not found" page.
export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  if (!user.isAdmin) notFound();
  const { t, locale } = await getT();

  // Admins can read all profiles (Row Level Security allows it).
  const supabase = await createClient();
  const { data: pending } = await supabase
    .from("profiles")
    .select("id, email, full_name, school_class, created_at")
    .eq("approved", false)
    .eq("role", "customer")
    .order("created_at", { ascending: true });

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
      <h1 className="text-3xl font-black sm:text-4xl">{t.admin.title}</h1>

      <section className="mt-8" aria-labelledby="pending-title">
        <h2 id="pending-title" className="text-2xl font-black">
          ⏳ {t.admin.pending}
          {pending && pending.length > 0 && (
            <span className="ml-2 rounded-full bg-orange px-2.5 py-0.5 align-middle text-base text-white dark:text-[#1f0f05]">
              {pending.length}
            </span>
          )}
        </h2>
        <p className="mt-1 text-muted">{t.admin.pendingIntro}</p>

        {!pending || pending.length === 0 ? (
          <p className="mt-6 rounded-2xl border border-line bg-surface p-5 text-center font-bold">{t.admin.noPending}</p>
        ) : (
          <ul className="mt-5 space-y-3">
            {pending.map((p) => (
              <li key={p.id} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-lg font-black">
                    {p.full_name || "—"}{" "}
                    <span className="rounded-full bg-yellow-soft px-2 py-0.5 text-sm font-extrabold">
                      {p.school_class || t.admin.noClass}
                    </span>
                  </p>
                  <p className="break-all text-sm text-muted">{p.email}</p>
                  <p className="text-xs text-muted">
                    {t.admin.signedUp} {formatDate(p.created_at, locale)}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <form action={approveUser}>
                    <input type="hidden" name="user_id" value={p.id} />
                    <button className="rounded-full bg-green px-5 py-2 font-extrabold text-on-green hover:bg-green-hover">
                      ✓ {t.admin.approve}
                    </button>
                  </form>
                  <form action={rejectUser}>
                    <input type="hidden" name="user_id" value={p.id} />
                    <RejectButton label={t.admin.reject} confirmText={t.admin.rejectConfirm} />
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="mt-12 rounded-2xl border border-dashed border-line p-5 text-center text-muted">{t.admin.comingSoon}</p>
    </div>
  );
}
