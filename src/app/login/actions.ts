"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { hasSupabase } from "@/lib/supabase/env";

export type AuthState = { error?: string; checkEmail?: boolean };

type ErrorKey = "invalid" | "notConfirmed" | "exists" | "weak" | "email" | "rate" | "generic" | "notConfigured";

function errorKey(err: { code?: string; message: string }): ErrorKey {
  const code = err.code ?? "";
  const msg = err.message.toLowerCase();
  if (code === "invalid_credentials" || msg.includes("invalid login")) return "invalid";
  if (code === "email_not_confirmed" || msg.includes("not confirmed")) return "notConfirmed";
  if (code === "user_already_exists" || msg.includes("already registered")) return "exists";
  if (code === "weak_password" || msg.includes("password")) return "weak";
  if (code === "email_address_invalid" || msg.includes("email")) return "email";
  if (code.includes("rate_limit") || msg.includes("rate limit")) return "rate";
  return "generic";
}

/** Only allow redirects to pages on this site (e.g. "/orders"). */
function safeNext(value: FormDataEntryValue | null) {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/account";
}

export async function login(_prev: AuthState, formData: FormData): Promise<AuthState> {
  if (!hasSupabase) return { error: "notConfigured" };
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: errorKey(error) };

  redirect(safeNext(formData.get("next")));
}

export async function signup(_prev: AuthState, formData: FormData): Promise<AuthState> {
  if (!hasSupabase) return { error: "notConfigured" };
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const fullName = String(formData.get("full_name") ?? "").trim().slice(0, 100);
  if (password.length < 8) return { error: "weak" };

  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host")}`;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeNext(formData.get("next")))}`,
      data: { full_name: fullName },
    },
  });
  if (error) return { error: errorKey(error) };

  // If email confirmation is switched off, the user is logged in straight away.
  if (data.session) redirect(safeNext(formData.get("next")));
  return { checkEmail: true };
}
