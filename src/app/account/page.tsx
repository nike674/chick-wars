import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { RoleBadge, TagBadge } from "@/components/RoleBadge";
import PushToggle from "./PushToggle";

export const metadata: Metadata = { title: "My account" };

export default async function AccountPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account");
  const { t, locale } = await getT();

  return (
    <div className="mx-auto max-w-lg px-4 py-10 sm:py-16">
      <div className="rounded-3xl border border-line bg-surface p-6 shadow-sm sm:p-8">
        <h1 className="text-3xl font-black">{t.account.title}</h1>
        {!user.approved && (
          <div role="status" className="mt-4 rounded-2xl border border-line bg-yellow-soft p-4">
            <p className="font-black">⏳ {t.account.pendingTitle}</p>
            <p className="mt-1 text-sm">{t.account.pendingText}</p>
          </div>
        )}
        <dl className="mt-6 space-y-4">
          <div>
            <dt className="text-sm font-bold text-muted">{t.account.email}</dt>
            <dd className="break-all text-lg font-bold">{user.email}</dd>
          </div>
          {user.fullName && (
            <div>
              <dt className="text-sm font-bold text-muted">{t.account.name}</dt>
              <dd className="text-lg font-bold">{user.fullName}</dd>
            </div>
          )}
          {user.schoolClass && (
            <div>
              <dt className="text-sm font-bold text-muted">{t.account.schoolClass}</dt>
              <dd className="text-lg font-bold">{user.schoolClass}</dd>
            </div>
          )}
          <div>
            <dt className="text-sm font-bold text-muted">{t.account.role}</dt>
            <dd className="mt-1">
              <RoleBadge role={user.role} label={t.account.roles[user.role]} />
            </dd>
          </div>
          {user.tags.length > 0 && (
            <div>
              <dt className="text-sm font-bold text-muted">{t.account.tags}</dt>
              <dd className="mt-1 flex flex-wrap gap-2">
                {user.tags.map((tag) => (
                  <TagBadge key={tag.name} {...tag} />
                ))}
              </dd>
            </div>
          )}
        </dl>

        <div className="mt-8 flex flex-wrap gap-3">
          {user.isAdmin && (
            <Link href="/admin" className="rounded-full bg-green px-5 py-3 font-extrabold text-on-green hover:bg-green-hover">
              {t.account.adminPanel}
            </Link>
          )}
          <form action="/auth/signout" method="post">
            <button className="rounded-full border border-line bg-surface-2 px-5 py-3 font-extrabold text-text hover:bg-bg">
              {t.account.logout}
            </button>
          </form>
        </div>

        {/* Order notifications: admins and the Owner only */}
        {user.isAdmin && <PushToggle t={t.account.push} locale={locale} />}
      </div>
    </div>
  );
}
