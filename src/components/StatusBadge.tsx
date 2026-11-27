import type { PackStatus } from "@/lib/sample-data";

const styles: Record<PackStatus, string> = {
  available: "bg-green text-on-green",
  upcoming: "bg-yellow text-[#2a2418]",
  sold_out: "bg-danger text-white dark:text-[#1a0d0b]",
  archived: "bg-surface-2 text-muted ring-1 ring-line",
};

export default function StatusBadge({ status, label }: { status: PackStatus; label: string }) {
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-wide ${styles[status]}`}>
      {label}
    </span>
  );
}
