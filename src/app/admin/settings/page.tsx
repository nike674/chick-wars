import { requireAdminPage } from "../guard";
import { addPickupPerson, deletePickupPerson, saveSettings, updatePickupPerson } from "./actions";
import Flash from "../Flash";
import SubmitButton from "../SubmitButton";
import { getT } from "@/i18n/server";
import { createClient } from "@/lib/supabase/server";

export default async function AdminSettingsPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  // Check FIRST, on every admin page (a check only in layout.tsx is not enough).
  await requireAdminPage("/admin/settings");
  const sp = await searchParams;
  const { t } = await getT();
  const a = t.admin.settings;

  const supabase = await createClient();
  const [{ data: settings }, { data: people }] = await Promise.all([
    supabase.from("settings").select("boxnow_fee_cents, shop_open").eq("id", 1).maybeSingle(),
    supabase.from("pickup_people").select("id, name, active").order("position"),
  ]);
  const input = "mt-1 w-full rounded-xl border border-line bg-bg px-3 py-2.5";

  return (
    <div className="max-w-3xl">
      <Flash ok={sp.ok} error={sp.error} messages={t.admin.msg} errors={t.admin.err} />

      <section className="mt-8">
        <h2 className="text-2xl font-black">{a.title}</h2>
        <form action={saveSettings} className="mt-4 space-y-4 rounded-2xl border border-line bg-surface p-4 sm:p-5">
          <label className="block max-w-xs text-sm font-bold">
            {a.boxnowFee}
            <input
              name="boxnow_fee"
              required
              inputMode="decimal"
              defaultValue={((settings?.boxnow_fee_cents ?? 0) / 100).toFixed(2)}
              className={input}
            />
          </label>
          <label className="flex cursor-pointer items-start gap-3 font-bold">
            <input name="shop_open" type="checkbox" defaultChecked={settings?.shop_open ?? true} className="mt-1 h-5 w-5 accent-[var(--green)]" />
            <span>
              {a.shopOpen}
              <span className="block text-sm font-normal text-muted">{a.shopOpenHint}</span>
            </span>
          </label>
          <SubmitButton label={a.save} pendingLabel={a.saving} full={false} />
        </form>
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-black">{a.pickupTitle}</h2>
        <p className="mt-1 text-muted">{a.pickupIntro}</p>

        <ul className="mt-4 space-y-3">
          {(people ?? []).map((p) => (
            <li key={p.id} className={`rounded-2xl border border-line bg-surface p-4 ${p.active ? "" : "opacity-70"}`}>
              <form action={updatePickupPerson} className="flex flex-wrap items-end gap-2">
                <input type="hidden" name="id" value={p.id} />
                <input type="hidden" name="intent" value="rename" />
                <label className="min-w-0 flex-1 text-sm font-bold">
                  {a.name}
                  {!p.active && <span className="ml-2 rounded-full bg-surface-2 px-2 text-xs">{a.hidden}</span>}
                  <input name="name" required maxLength={40} defaultValue={p.name} className={input} />
                </label>
                <SubmitButton label={a.rename} pendingLabel="…" variant="secondary" full={false} />
              </form>
              <div className="mt-2 flex flex-wrap gap-2">
                <form action={updatePickupPerson}>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="intent" value={p.active ? "hide" : "show"} />
                  <SubmitButton label={p.active ? a.hide : a.show} pendingLabel="…" variant="secondary" small full={false} />
                </form>
                <form action={deletePickupPerson}>
                  <input type="hidden" name="id" value={p.id} />
                  <SubmitButton label={a.delete} pendingLabel="…" confirmText={a.deleteConfirm} variant="danger" small full={false} />
                </form>
              </div>
            </li>
          ))}
        </ul>

        <form action={addPickupPerson} className="mt-4 flex flex-wrap items-end gap-2 rounded-2xl border border-dashed border-line p-4">
          <label className="min-w-0 flex-1 text-sm font-bold">
            {a.addName}
            <input name="name" required maxLength={40} placeholder={a.addPlaceholder} className={input} />
          </label>
          <SubmitButton label={`＋ ${a.add}`} pendingLabel="…" full={false} />
        </form>
      </section>
    </div>
  );
}
