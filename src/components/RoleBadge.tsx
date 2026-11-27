import type { Role } from "@/lib/types";

const styles: Record<Role, string> = {
  owner: "bg-orange text-white dark:text-[#1f0f05]",
  admin: "bg-green text-on-green",
  customer: "bg-surface-2 text-muted ring-1 ring-line",
};

export function RoleBadge({ role, label }: { role: Role; label: string }) {
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-wide ${styles[role]}`}>
      {role === "owner" ? "★ " : ""}
      {label}
    </span>
  );
}

export function TagBadge({ name, color }: { name: string; color: string }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs font-bold"
    >
      <span className="h-2 w-2 rounded-full" style={{ background: color }} aria-hidden />
      {name}
    </span>
  );
}
