import type { SupabaseClient } from "@supabase/supabase-js";
import { signedUrls } from "./academy";
import { summarizeReactions, type MediaKind, type ReactionSummary } from "./community-utils";

// Kanalen en berichten. RLS bepaalt welke kanalen iemand ziet: die van de eigen groepen (beheerders alles).

export type Layout = "chat" | "moodboard";
export type Channel = { id: string; name: string; description: string | null; members_can_post: boolean; position: number; layout: Layout };

export type Comment = { id: string; author_user: string; author_name: string; author_admin: boolean; body: string; created_at: string };

export type Post = {
  id: string;
  author_user: string;
  author_name: string;
  author_admin: boolean;
  body: string | null;
  media_path: string | null;
  media_kind: MediaKind | null;
  media_url: string | null;
  video_url: string | null;
  created_at: string;
  comments: Comment[];
  reactions: ReactionSummary[];
};

export const PAGE_SIZE = 20;

export async function listChannels(sb: SupabaseClient): Promise<Channel[]> {
  const { data, error } = await sb.from("channels")
    .select("id, name, description, members_can_post, position, layout").order("position").order("name");
  if (error) throw error;
  return (data ?? []) as Channel[];
}

// Laatste bericht per kanaal, voor het overzicht.
export async function lastPostTimes(sb: SupabaseClient, ids: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  await Promise.all(ids.map(async (id) => {
    const { data } = await sb.from("posts").select("created_at").eq("channel_id", id)
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (data) out.set(id, data.created_at as string);
  }));
  return out;
}

export async function getChannel(sb: SupabaseClient, id: string): Promise<Channel | null> {
  const { data } = await sb.from("channels")
    .select("id, name, description, members_can_post, position, layout").eq("id", id).maybeSingle();
  return (data as Channel | null) ?? null;
}

export async function canPost(sb: SupabaseClient, id: string): Promise<boolean> {
  const { data } = await sb.rpc("can_post_channel", { p_channel_id: id });
  return data === true;
}

// Een pagina berichten (nieuwste eerst), met reacties, emoji's en tijdelijke links naar bestanden.
export async function getFeed(sb: SupabaseClient, channelId: string, userId: string, before?: string): Promise<{ posts: Post[]; more: boolean }> {
  let q = sb.from("posts")
    .select("id, author_user, author_name, author_admin, body, media_path, media_kind, video_url, created_at")
    .eq("channel_id", channelId).order("created_at", { ascending: false }).limit(PAGE_SIZE + 1);
  if (before) q = q.lt("created_at", before);
  const { data, error } = await q;
  if (error) throw error;
  const rows = (data ?? []) as Omit<Post, "comments" | "reactions" | "media_url">[];
  const more = rows.length > PAGE_SIZE;
  const page = rows.slice(0, PAGE_SIZE);
  if (!page.length) return { posts: [], more: false };

  const ids = page.map((p) => p.id);
  const [comments, reactions, urls] = await Promise.all([
    sb.from("post_comments").select("id, post_id, author_user, author_name, author_admin, body, created_at")
      .in("post_id", ids).order("created_at"),
    sb.from("post_reactions").select("post_id, user_id, emoji").in("post_id", ids),
    signedUrls(sb, page.map((p) => p.media_path)),
  ]);
  if (comments.error) throw comments.error;
  if (reactions.error) throw reactions.error;
  const byPost = new Map<string, Comment[]>();
  for (const c of (comments.data ?? []) as (Comment & { post_id: string })[]) {
    byPost.set(c.post_id, [...(byPost.get(c.post_id) ?? []), c]);
  }
  const summary = summarizeReactions(reactions.data ?? [], userId);
  return {
    more,
    posts: page.map((p) => ({
      ...p,
      media_url: p.media_path ? urls.get(p.media_path) ?? null : null,
      comments: byPost.get(p.id) ?? [],
      reactions: summary.get(p.id) ?? [],
    })),
  };
}
