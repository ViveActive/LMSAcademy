"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { isUuid } from "@/lib/community-utils";
import { nextPosition } from "@/lib/admin-utils";

// Kanalen beheren. requireAdmin stuurt niet-beheerders weg; de database (RLS) controleert het opnieuw.

const URL_ = "/beheer/kanalen";
function text(fd: FormData, key: string, max = 200): string {
  return String(fd.get(key) ?? "").trim().slice(0, max);
}
const layout = (fd: FormData) => (fd.get("layout") === "moodboard" ? "moodboard" : "chat");
function fail(what: string, error: { message: string } | null): never {
  throw new Error(`${what} lukte niet${error ? `: ${error.message}` : ""}`);
}

type Sb = Awaited<ReturnType<typeof requireAdmin>>["supabase"];
async function setGroups(supabase: Sb, channelId: string, wanted: Set<string>) {
  const { data: current, error } = await supabase.from("channel_groups").select("group_id").eq("channel_id", channelId);
  if (error) fail("Groepen ophalen", error);
  const have = new Set((current ?? []).map((r) => r.group_id as string));
  const add = [...wanted].filter((g) => !have.has(g)).map((group_id) => ({ group_id, channel_id: channelId }));
  const remove = [...have].filter((g) => !wanted.has(g));
  if (add.length) {
    const r = await supabase.from("channel_groups").insert(add);
    if (r.error) fail("Groep koppelen", r.error);
  }
  if (remove.length) {
    const r = await supabase.from("channel_groups").delete().eq("channel_id", channelId).in("group_id", remove);
    if (r.error) fail("Groep loskoppelen", r.error);
  }
}

export async function createChannel(fd: FormData) {
  const { supabase } = await requireAdmin();
  const name = text(fd, "name");
  if (!name) throw new Error("Geef het kanaal een naam");
  const { data: all } = await supabase.from("channels").select("position");
  const { data, error } = await supabase.from("channels").insert({
    name, description: text(fd, "description", 500) || null, members_can_post: fd.get("members_can_post") === "on", layout: layout(fd),
    position: nextPosition((all ?? []).map((c) => c.position as number)),
  }).select("id").single();
  if (error || !data) fail("Kanaal aanmaken", error);
  await setGroups(supabase, data.id as string, new Set(fd.getAll("group_id").map(String)));
  redirect(`${URL_}?opgeslagen=1&open=${data.id}#kanaal-${data.id}`);
}

export async function updateChannel(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = text(fd, "channel_id", 40);
  const name = text(fd, "name");
  if (!isUuid(id) || !name) throw new Error("Geef het kanaal een naam");
  const { error } = await supabase.from("channels").update({
    name, description: text(fd, "description", 500) || null, members_can_post: fd.get("members_can_post") === "on", layout: layout(fd),
  }).eq("id", id);
  if (error) fail("Kanaal opslaan", error);
  await setGroups(supabase, id, new Set(fd.getAll("group_id").map(String)));
  redirect(`${URL_}?opgeslagen=1&open=${id}#kanaal-${id}`);
}

export async function deleteChannel(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = text(fd, "channel_id", 40);
  if (!isUuid(id)) return;
  const { error } = await supabase.from("channels").delete().eq("id", id);
  if (error) fail("Kanaal verwijderen", error);
  redirect(URL_);
}

// Voor elke zichtbare groep die nog geen eigen kanaal heeft, een kanaal met de naam van de groep.
export async function createGroupChannels() {
  const { supabase } = await requireAdmin();
  const [{ data: groups }, { data: links }, { data: all }] = await Promise.all([
    supabase.from("groups").select("id, name").eq("hidden", false).order("name"),
    supabase.from("channel_groups").select("group_id"),
    supabase.from("channels").select("position"),
  ]);
  const covered = new Set((links ?? []).map((l) => l.group_id as string));
  let pos = nextPosition((all ?? []).map((c) => c.position as number));
  for (const g of groups ?? []) {
    if (covered.has(g.id as string)) continue;
    const { data, error } = await supabase.from("channels").insert({ name: g.name, position: pos++ }).select("id").single();
    if (error || !data) fail("Kanaal aanmaken", error);
    const r = await supabase.from("channel_groups").insert({ channel_id: data.id, group_id: g.id });
    if (r.error) fail("Groep koppelen", r.error);
  }
  redirect(`${URL_}?opgeslagen=1`);
}
