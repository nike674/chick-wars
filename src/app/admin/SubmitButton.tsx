"use client";

import { useFormStatus } from "react-dom";

/**
 * A form button that shows "working…" and can't be pressed twice while the
 * server is busy. Optionally asks "are you sure?" first.
 */
export default function SubmitButton({
  label,
  pendingLabel,
  confirmText,
  variant = "primary",
}: {
  label: string;
  pendingLabel: string;
  confirmText?: string;
  variant?: "primary" | "danger";
}) {
  const { pending } = useFormStatus();
  const styles =
    variant === "primary"
      ? "bg-green text-on-green hover:bg-green-hover"
      : "border border-danger/50 bg-surface text-danger hover:bg-danger/10";
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      onClick={(e) => {
        if (confirmText && !window.confirm(confirmText)) e.preventDefault();
      }}
      className={`w-full rounded-full px-5 py-2.5 font-extrabold transition disabled:cursor-wait disabled:opacity-60 ${styles}`}
    >
      {pending ? pendingLabel : label}
    </button>
  );
}
