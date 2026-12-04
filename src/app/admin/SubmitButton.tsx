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
  small = false,
  full = true,
}: {
  label: string;
  pendingLabel: string;
  confirmText?: string;
  variant?: "primary" | "secondary" | "danger";
  small?: boolean;
  full?: boolean;
}) {
  const { pending } = useFormStatus();
  const styles = {
    primary: "bg-green text-on-green hover:bg-green-hover",
    secondary: "border border-line bg-surface text-text hover:bg-surface-2",
    danger: "border border-danger/50 bg-surface text-danger hover:bg-danger/10",
  }[variant];
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      onClick={(e) => {
        if (confirmText && !window.confirm(confirmText)) e.preventDefault();
      }}
      className={`${full ? "w-full" : ""} rounded-full font-extrabold transition disabled:cursor-wait disabled:opacity-60 ${
        small ? "px-3.5 py-1.5 text-sm" : "px-5 py-2.5"
      } ${styles}`}
    >
      {pending ? pendingLabel : label}
    </button>
  );
}
