import { requireAdminPage } from "../../guard";
import Link from "next/link";
import PackForm from "../PackForm";
import { getT } from "@/i18n/server";

export default async function NewPackPage() {
  // Check FIRST, on every admin page (a check only in layout.tsx is not enough).
  await requireAdminPage("/admin/packs/new");
  const { t } = await getT();
  const a = t.admin.packs;
  const nextMonth = new Date();
  nextMonth.setMonth(nextMonth.getMonth() + 1, 1);

  return (
    <div className="max-w-3xl">
      <Link href="/admin/packs" className="mt-6 inline-block font-bold text-green-text hover:underline">
        ← {a.back}
      </Link>
      <h2 className="mt-2 text-2xl font-black">{a.newTitle}</h2>
      <p className="mt-1 text-muted">{a.newHint}</p>
      <PackForm
        values={{
          slug: "",
          name_en: "",
          name_bg: "",
          description_en: "",
          description_bg: "",
          price: "12.50",
          stock_limit: 200,
          preorder_limit: 50,
          release_date: nextMonth.toISOString().slice(0, 10),
          status: "upcoming",
          color: "#3f8a3a",
        }}
        labels={a}
        statusLabels={t.status}
        errors={t.admin.err}
      />
    </div>
  );
}
