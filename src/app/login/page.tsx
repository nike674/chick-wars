import { redirect } from "next/navigation";
import type { Metadata } from "next";
import AuthForm from "./AuthForm";
import { getT } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next = "/account", error } = await searchParams;
  if (await getCurrentUser()) redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/account");
  const { t } = await getT();

  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:py-16">
      <div className="rounded-3xl border border-line bg-surface p-6 shadow-sm sm:p-8">
        <h1 className="text-3xl font-black">{t.auth.loginTitle}</h1>
        <p className="mb-6 mt-1 text-muted">{t.auth.needAccount}</p>
        <AuthForm t={t.auth} next={next} initialError={error} />
      </div>
    </div>
  );
}
