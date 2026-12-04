"use server";

import { revalidatePath } from "next/cache";
import { UUID, backWith, requireAdminAction, safeBack } from "../guard";
import { createClient } from "@/lib/supabase/server";

function done(back: string, ok: string): never {
  revalidatePath("/", "layout");
  backWith(back, "ok", ok);
}

/**
 * Make someone an admin, or take admin rights away.
 * The Owner can never be changed (checked here AND by the database trigger),
 * and you can't remove your own admin rights by accident.
 */
export async function setRole(formData: FormData) {
  const back = safeBack(formData.get("back"), "/admin/users");
  const me = await requireAdminAction(back);
  const id = String(formData.get("profile_id") ?? "");
  const role = String(formData.get("role") ?? "");
  if (!UUID.test(id) || (role !== "admin" && role !== "customer")) backWith(back, "error", "invalid");
  if (id === me.id) backWith(back, "error", "notYourself");

  const supabase = await createClient();
  const { data: target } = await supabase.from("profiles").select("role").eq("id", id).maybeSingle();
  if (!target) backWith(back, "error", "notFound");
  if (target.role === "owner") backWith(back, "error", "ownerProtected");

  const { data, error } = await supabase.from("profiles").update({ role }).eq("id", id).select("id");
  if (error) backWith(back, "error", error.message.includes("Owner") ? "ownerProtected" : error.message);
  if (!data?.length) backWith(back, "error", "notSaved");
  done(back, role === "admin" ? "madeAdmin" : "removedAdmin");
}

export async function addTagToUser(formData: FormData) {
  const back = safeBack(formData.get("back"), "/admin/users");
  await requireAdminAction(back);
  const profileId = String(formData.get("profile_id") ?? "");
  const tagId = String(formData.get("tag_id") ?? "");
  if (!UUID.test(profileId) || !UUID.test(tagId)) backWith(back, "error", "chooseTag");

  const supabase = await createClient();
  const { error } = await supabase.from("profile_tags").insert({ profile_id: profileId, tag_id: tagId });
  if (error && error.code !== "23505") backWith(back, "error", error.message);
  done(back, "tagAdded");
}

export async function removeTagFromUser(formData: FormData) {
  const back = safeBack(formData.get("back"), "/admin/users");
  await requireAdminAction(back);
  const profileId = String(formData.get("profile_id") ?? "");
  const tagId = String(formData.get("tag_id") ?? "");
  if (!UUID.test(profileId) || !UUID.test(tagId)) backWith(back, "error", "invalid");

  const supabase = await createClient();
  const { error } = await supabase.from("profile_tags").delete().eq("profile_id", profileId).eq("tag_id", tagId);
  if (error) backWith(back, "error", error.message);
  done(back, "tagRemoved");
}

export async function createTag(formData: FormData) {
  const back = safeBack(formData.get("back"), "/admin/users");
  await requireAdminAction(back);
  const name = String(formData.get("name") ?? "").trim().replace(/\s+/g, " ").slice(0, 24);
  const color = String(formData.get("color") ?? "");
  if (!name) backWith(back, "error", "nameRequired");

  const supabase = await createClient();
  const { error } = await supabase
    .from("tags")
    .insert({ name, color: /^#[0-9a-f]{6}$/i.test(color) ? color : "#3f8a3a" });
  if (error) backWith(back, "error", error.code === "23505" ? "tagExists" : error.message);
  done(back, "tagCreated");
}

export async function deleteTag(formData: FormData) {
  const back = safeBack(formData.get("back"), "/admin/users");
  await requireAdminAction(back);
  const id = String(formData.get("tag_id") ?? "");
  if (!UUID.test(id)) backWith(back, "error", "invalid");

  const supabase = await createClient();
  const { error } = await supabase.from("tags").delete().eq("id", id);
  if (error) backWith(back, "error", error.message);
  done(back, "tagDeleted");
}
