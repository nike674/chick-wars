"use server";

import { getCurrentUser } from "@/lib/auth";
import { getVapidKeys, notifyUserTest } from "@/lib/notify";
import { adminKeyKind, createAdminClient, hasAdminKey } from "@/lib/supabase/admin";

type Result = { ok: true } | { ok: false; error: "notAdmin" | "notConfigured" | "invalid" | "failed" };

async function requireAdmin() {
  const user = await getCurrentUser();
  return user?.isAdmin ? user : null;
}

/**
 * Public key the phone needs to subscribe.
 * "missingKey" = SUPABASE_SECRET_KEY isn't in Vercel (or no redeploy since adding it).
 * "badKey"     = the key is there but the database refused it (wrong key, or table missing).
 */
export async function getPushPublicKey(): Promise<{ key: string } | { error: "notAdmin" | "missingKey" | "badKey"; detail?: string }> {
  if (!(await requireAdmin())) return { error: "notAdmin" };
  if (!hasAdminKey) return { error: "missingKey" };
  try {
    return { key: (await getVapidKeys()).publicKey };
  } catch (e) {
    console.error("getPushPublicKey:", e);
    return { error: "badKey", detail: `Key: ${adminKeyKind()} · Database said: ${(e as Error).message.slice(0, 200)}` };
  }
}

export async function savePushSubscription(
  sub: { endpoint: string; keys: { p256dh: string; auth: string } },
  locale: "en" | "bg",
): Promise<Result> {
  const user = await requireAdmin();
  if (!user) return { ok: false, error: "notAdmin" };
  if (!hasAdminKey) return { ok: false, error: "notConfigured" };

  const endpoint = String(sub?.endpoint ?? "");
  const p256dh = String(sub?.keys?.p256dh ?? "");
  const auth = String(sub?.keys?.auth ?? "");
  if (!endpoint.startsWith("https://") || endpoint.length > 1000 || !p256dh || !auth || p256dh.length > 200 || auth.length > 100) {
    return { ok: false, error: "invalid" };
  }

  const { error } = await createAdminClient()
    .from("push_subscriptions")
    .upsert(
      { user_id: user.id, endpoint, p256dh, auth, locale: locale === "bg" ? "bg" : "en" },
      { onConflict: "endpoint" },
    );
  if (error) {
    console.error("savePushSubscription:", error.message);
    return { ok: false, error: "failed" };
  }
  return { ok: true };
}

export async function removePushSubscription(endpoint: string): Promise<Result> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "notAdmin" };
  if (!hasAdminKey) return { ok: false, error: "notConfigured" };
  await createAdminClient().from("push_subscriptions").delete().eq("endpoint", String(endpoint)).eq("user_id", user.id);
  return { ok: true };
}

export async function sendTestPush(): Promise<{ ok: boolean; text: string }> {
  const user = await requireAdmin();
  if (!user) return { ok: false, text: "Not an admin" };
  if (!hasAdminKey) return { ok: false, text: "SUPABASE_SECRET_KEY missing" };
  try {
    const r = await notifyUserTest(user.id);
    const text = `Devices: ${r.devices} · sent: ${r.sent}${r.failed.length ? ` · failed: ${r.failed.join(" | ")}` : ""}`;
    return { ok: r.sent > 0 && r.failed.length === 0, text };
  } catch (e) {
    console.error("sendTestPush:", e);
    return { ok: false, text: (e as Error).message.slice(0, 200) };
  }
}
