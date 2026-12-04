import Link from "next/link";
import { notFound } from "next/navigation";
import { deletePack } from "../actions";
import ImageManager from "../ImageManager";
import PackForm from "../PackForm";
import Flash from "../../Flash";
import SubmitButton from "../../SubmitButton";
import { UUID, requireAdminPage } from "../../guard";
import { getT } from "@/i18n/server";
import { packImageUrl } from "@/lib/packs";
import { createClient } from "@/lib/supabase/server";

export default async function EditPackPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  // Check FIRST, on every admin page (a check only in layout.tsx is not enough).
  await requireAdminPage("/admin/packs");
  const { id } = await params;
  const sp = await searchParams;
  if (!UUID.test(id)) notFound();
  const { t, locale } = await getT();
  const a = t.admin.packs;

  const supabase = await createClient();
  const { data: p } = await supabase
    .from("packs")
    .select("*, pack_images(id, path, position)")
    .eq("id", id)
    .maybeSingle();
  if (!p) notFound();

  const images = ((p.pack_images ?? []) as { id: string; path: string; position: number }[])
    .sort((x, y) => x.position - y.position)
    .map((img) => ({ id: img.id, url: packImageUrl(img.path) }));

  return (
    <div className="max-w-3xl">
      <Flash ok={sp.ok} error={sp.error} messages={t.admin.msg} errors={t.admin.err} />

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
        <Link href="/admin/packs" className="font-bold text-green-text hover:underline">
          ← {a.back}
        </Link>
        <Link href={`/shop/${p.slug}`} className="font-bold text-green-text hover:underline">
          {a.view} ↗
        </Link>
      </div>
      <h2 className="mt-2 text-2xl font-black">
        {a.editTitle}: {locale === "bg" ? p.name_bg : p.name_en}
      </h2>

      <ImageManager packId={p.id} images={images} labels={a} />

      <h2 className="mt-10 text-2xl font-black">📝 {a.details}</h2>
      <PackForm
        values={{
          id: p.id,
          slug: p.slug,
          name_en: p.name_en,
          name_bg: p.name_bg,
          description_en: p.description_en,
          description_bg: p.description_bg,
          price: (p.price_cents / 100).toFixed(2),
          stock_limit: p.stock_limit,
          preorder_limit: p.preorder_limit,
          release_date: p.release_date,
          status: p.status,
          color: p.color,
          stock_reserved: p.stock_reserved,
          preorder_reserved: p.preorder_reserved,
        }}
        labels={a}
        statusLabels={t.status}
        errors={t.admin.err}
      />

      <section className="mt-12 rounded-2xl border border-danger/40 p-4 sm:p-5">
        <h2 className="text-xl font-black text-danger">{a.delete}</h2>
        <p className="mt-1 text-sm text-muted">{a.deleteHint}</p>
        <form action={deletePack} className="mt-3">
          <input type="hidden" name="id" value={p.id} />
          <SubmitButton label={a.delete} pendingLabel={a.saving} confirmText={a.deleteConfirm} variant="danger" full={false} />
        </form>
      </section>
    </div>
  );
}
