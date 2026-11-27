import { notFound, redirect } from "next/navigation";
import { getT } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";

// Checked on the server: non-admins get a "not found" page.
export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  if (!user.isAdmin) notFound();
  const { t } = await getT();
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="text-3xl font-black">{t.admin.title}</h1>
      <p className="mt-3 text-muted">{t.admin.comingSoon}</p>
    </div>
  );
}
