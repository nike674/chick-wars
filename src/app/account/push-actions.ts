"use server";

import { getCurrentUser } from "@/lib/auth";
import { getVapidKeys, notifyUserTest } from "@/lib/notify";
import { createAdminClient, hasAdminKey } from "@/lib/supabase/admin";

type Result = { ok: true } | { ok: false; error: "notAdmin" | "notConfigured" | "invalid" | "failed" };

async function requireAdmin() {
  const user = await getCurrentUser();
  return user?.isAdmin ? user : null;
}

/** Public key the phone needs to subscribe. null = server not set up yet. */
export async function getPushPublicKey(): Promise<string | null> {
  if (!(await requireAdmin()) || !hasAdminKey) return null;
  try {
    return (await getVapidKeys()).publicKey;
  } catch (e) {
    console.error("getPushPublicKey:", e);
    return null;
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

export async function sendTestPush(): Promise<Result> {
  const user = await requireAdmin();
  if (!user) return { ok: false, error: "notAdmin" };
  if (!hasAdminKey) return { ok: false, error: "notConfigured" };
  try {
    await notifyUserTest(user.id);
    return { ok: true };
  } catch (e) {
    console.error("sendTestPush:", e);
    return { ok: false, error: "failed" };
  }
}
