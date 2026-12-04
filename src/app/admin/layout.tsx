import type { Metadata } from "next";
import AdminTabs from "./AdminTabs";
import { requireAdminPage } from "./guard";
import { getT } from "@/i18n/server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Admin" };

// Every admin page is checked on the server (and again by the database rules).
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdminPage();
  const { t } = await getT();

  const supabase = await createClient();
  const [{ count }, { count: reports }] = await Promise.all([
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "awaiting_approval"),
    supabase.from("chat_reports").select("id", { count: "exact", head: true }).eq("resolved", false),
  ]);

  const tabs = [
    { href: "/admin", label: `⏳ ${t.admin.tabs.approve}`, count: count ?? 0 },
    { href: "/admin/orders", label: `📦 ${t.admin.tabs.orders}` },
    { href: "/admin/packs", label: `🃏 ${t.admin.tabs.packs}` },
    { href: "/admin/settings", label: `⚙️ ${t.admin.tabs.settings}` },
    { href: "/admin/users", label: `👥 ${t.admin.tabs.users}` },
    { href: "/admin/chat", label: `🚩 ${t.admin.tabs.chat}`, count: reports ?? 0 },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-10">
      <h1 className="text-3xl font-black sm:text-4xl">{t.admin.title}</h1>
      <AdminTabs items={tabs} />
      {children}
    </div>
  );
}
