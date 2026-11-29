import "server-only";
import { cache } from "react";
import { createClient } from "./supabase/server";
import { hasSupabase } from "./supabase/env";
import type { Role } from "./types";

export type CurrentUser = {
  id: string;
  email: string;
  fullName: string | null;
  role: Role;
  isAdmin: boolean;
  approved: boolean; // admins are always approved
  schoolClass: string | null;
  tags: { name: string; color: string }[];
};

/** The logged-in user with their profile, or null. Cached per request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  if (!hasSupabase) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("full_name, role, approved, school_class, profile_tags(tags(name, color))")
    .eq("id", user.id)
    .maybeSingle();
  if (error) console.error("Could not load profile:", error.message);

  const role = (profile?.role ?? "customer") as Role;
  const tags =
    (profile?.profile_tags as unknown as { tags: { name: string; color: string } | null }[] | undefined)
      ?.map((pt) => pt.tags)
      .filter((t): t is { name: string; color: string } => Boolean(t)) ?? [];

  return {
    id: user.id,
    email: user.email ?? "",
    fullName: profile?.full_name ?? null,
    role,
    isAdmin: role === "admin" || role === "owner",
    approved: role === "admin" || role === "owner" || Boolean(profile?.approved),
    schoolClass: profile?.school_class ?? null,
    tags,
  };
});
