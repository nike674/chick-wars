"use client";

import { useFormStatus } from "react-dom";

/** "Cancel order" button that asks "are you sure?" first. */
export default function CancelButton({ label, confirmText, pendingLabel }: { label: string; confirmText: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      onClick={(e) => {
        if (!window.confirm(confirmText)) e.preventDefault();
      }}
      className="w-full rounded-full border border-danger/50 bg-surface px-6 py-3 font-extrabold text-danger transition hover:bg-danger/10 disabled:opacity-50 sm:w-auto"
    >
      {pending ? pendingLabel : label}
    </button>
  );
}
