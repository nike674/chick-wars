"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { createPost, type FormState } from "./actions";
import type { Dict } from "@/i18n/dictionaries";

function Submit({ label, pending: p }: { label: string; pending: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="rounded-full bg-green px-6 py-3 font-extrabold text-on-green hover:bg-green-hover disabled:opacity-60">
      {pending ? p : label}
    </button>
  );
}

export default function NewPostForm({ labels, errors }: { labels: Dict["chat"]; errors: Record<string, string> }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState<FormState, FormData>(createPost, {});
  const input = "mt-1 w-full rounded-xl border border-line bg-bg px-3 py-2.5";

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="rounded-full bg-green px-6 py-3 font-extrabold text-on-green hover:bg-green-hover">
        ＋ {labels.newPost}
      </button>
    );

  return (
    <form action={action} className="space-y-3 rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <h2 className="text-xl font-black">{labels.newPost}</h2>
      {state.error && (
        <p role="alert" className="rounded-xl bg-danger/10 px-4 py-2 font-bold text-danger">
          ⚠️ {errors[state.error] ?? errors.generic}
        </p>
      )}
      <label className="block text-sm font-bold">
        {labels.postTitle} *
        <input name="title" required maxLength={80} placeholder={labels.postTitleExample} className={input} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-bold">
          🎁 {labels.have}
          <textarea name="have" rows={2} maxLength={300} className={input} />
        </label>
        <label className="block text-sm font-bold">
          🔍 {labels.want}
          <textarea name="want" rows={2} maxLength={300} className={input} />
        </label>
      </div>
      <label className="block text-sm font-bold">
        {labels.details}
        <textarea name="body" rows={3} maxLength={1000} className={input} />
      </label>
      <p className="text-xs text-muted">{labels.hiddenNote}</p>
      <div className="flex flex-wrap gap-2">
        <Submit label={labels.post} pending={labels.sending} />
        <button type="button" onClick={() => setOpen(false)} className="rounded-full border border-line px-5 py-3 font-bold hover:bg-surface-2">
          {labels.cancel}
        </button>
      </div>
    </form>
  );
}
