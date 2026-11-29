"use client";

export default function RejectButton({ label, confirmText }: { label: string; confirmText: string }) {
  return (
    <button
      type="submit"
      onClick={(e) => {
        if (!window.confirm(confirmText)) e.preventDefault();
      }}
      className="rounded-full border border-danger/50 bg-surface px-4 py-2 font-extrabold text-danger hover:bg-danger/10"
    >
      {label}
    </button>
  );
}
