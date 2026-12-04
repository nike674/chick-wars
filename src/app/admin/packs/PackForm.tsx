"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { savePack, type PackFormState } from "./actions";

export type PackFormValues = {
  id?: string;
  slug: string;
  name_en: string;
  name_bg: string;
  description_en: string;
  description_bg: string;
  price: string; // euros, e.g. "12.50"
  stock_limit: number;
  preorder_limit: number;
  release_date: string;
  status: "upcoming" | "available" | "sold_out" | "archived";
  color: string;
  stock_reserved?: number;
  preorder_reserved?: number;
};

type Labels = Record<string, string>;

function Save({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-full bg-green px-6 py-3 text-lg font-extrabold text-on-green transition hover:bg-green-hover disabled:cursor-wait disabled:opacity-60 sm:w-auto"
    >
      {pending ? pendingLabel : label}
    </button>
  );
}

export default function PackForm({
  values,
  labels,
  statusLabels,
  errors,
}: {
  values: PackFormValues;
  labels: Labels;
  statusLabels: Record<string, string>;
  errors: Record<string, string>;
}) {
  const [state, action] = useActionState<PackFormState, FormData>(savePack, {});
  const input = "mt-1 w-full rounded-xl border border-line bg-bg px-3 py-2.5";
  const label = "block text-sm font-bold";
  const editing = Boolean(values.id);

  return (
    <form action={action} className="mt-6 space-y-5">
      {values.id && <input type="hidden" name="id" value={values.id} />}

      {state.error && (
        <p role="alert" className="break-words rounded-2xl border border-danger/40 bg-danger/10 px-5 py-4 font-bold text-danger">
          ⚠️ {errors[state.error] ?? state.error}
          {state.detail && <span className="block text-sm font-normal">{state.detail}</span>}
        </p>
      )}

      <fieldset className="grid gap-4 rounded-2xl border border-line bg-surface p-4 sm:grid-cols-2 sm:p-5">
        <label className={label}>
          {labels.nameEn} *
          <input name="name_en" required maxLength={80} defaultValue={values.name_en} className={input} />
        </label>
        <label className={label}>
          {labels.nameBg}
          <input name="name_bg" maxLength={80} defaultValue={values.name_bg} className={input} />
        </label>
        <label className={label}>
          {labels.descEn}
          <textarea name="description_en" rows={3} maxLength={2000} defaultValue={values.description_en} className={input} />
        </label>
        <label className={label}>
          {labels.descBg}
          <textarea name="description_bg" rows={3} maxLength={2000} defaultValue={values.description_bg} className={input} />
        </label>
      </fieldset>

      <fieldset className="grid gap-4 rounded-2xl border border-line bg-surface p-4 sm:grid-cols-3 sm:p-5">
        <label className={label}>
          {labels.price} *
          <input name="price" required inputMode="decimal" placeholder="12.50" defaultValue={values.price} className={input} />
        </label>
        <label className={label}>
          {labels.stockLimit} *
          <input name="stock_limit" required type="number" min={0} max={100000} defaultValue={values.stock_limit} className={input} />
          {editing && (
            <span className="mt-1 block font-normal text-muted">
              {labels.ordered}: {values.stock_reserved ?? 0}
            </span>
          )}
        </label>
        <label className={label}>
          {labels.preorderLimit}
          <input name="preorder_limit" type="number" min={0} max={100000} defaultValue={values.preorder_limit} className={input} />
          <span className="mt-1 block font-normal text-muted">
            {editing && `${labels.preordered}: ${values.preorder_reserved ?? 0} · `}
            {labels.preorderHint}
          </span>
        </label>
        <label className={label}>
          {labels.releaseDate} *
          <input name="release_date" required type="date" defaultValue={values.release_date} className={input} />
        </label>
        <label className={label}>
          {labels.status} *
          <select name="status" defaultValue={values.status} className={input}>
            {(["upcoming", "available", "sold_out", "archived"] as const).map((s) => (
              <option key={s} value={s}>
                {statusLabels[s]}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          {labels.color}
          <input name="color" type="color" defaultValue={values.color} className="mt-1 h-11 w-full cursor-pointer rounded-xl border border-line bg-bg p-1" />
        </label>
        <label className={`${label} sm:col-span-3`}>
          {labels.slug}
          <input name="slug" maxLength={80} defaultValue={values.slug} placeholder="frost-coop" className={input} />
          <span className="mt-1 block font-normal text-muted">{labels.slugHint}</span>
        </label>
      </fieldset>

      <p className="text-sm text-muted">{labels.statusHint}</p>

      <Save label={editing ? labels.save : labels.create} pendingLabel={labels.saving} />
    </form>
  );
}
