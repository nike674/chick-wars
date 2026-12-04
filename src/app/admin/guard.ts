import "server-only";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** For admin pages: logged-out → login page, not an admin → "not found". */
export async function requireAdminPage(next = "/admin") {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (!user.isAdmin) notFound();
  return user;
}

/** Only allow going back to admin pages (never to another website). */
export function safeBack(value: FormDataEntryValue | null, fallback: string) {
  const v = String(value ?? "");
  return v.startsWith("/admin") && !v.startsWith("//") ? v : fallback;
}

/** Go back to an admin page with a success (?ok=) or error (?error=) message. */
export function backWith(path: string, kind: "ok" | "error", value: string): never {
  const url = new URL(path, "http://x");
  url.searchParams.delete("ok");
  url.searchParams.delete("error");
  url.searchParams.set(kind, value.slice(0, 300));
  redirect(url.pathname + url.search);
}

/** Server actions: stop unless the caller is an admin. */
export async function requireAdminAction(back: string) {
  const user = await getCurrentUser();
  if (!user?.isAdmin) backWith(back, "error", "notAdmin");
  return user;
}

/** Euros typed by a person ("12.50", "12,50", "12") → cents, or null if invalid. */
export function eurosToCents(value: FormDataEntryValue | null): number | null {
  const s = String(value ?? "").trim().replace(",", ".");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(parseFloat(s) * 100);
}

export function intIn(value: FormDataEntryValue | null, min: number, max: number): number | null {
  const s = String(value ?? "").trim();
  if (!/^\d{1,7}$/.test(s)) return null;
  const n = parseInt(s, 10);
  return n >= min && n <= max ? n : null;
}
