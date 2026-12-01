"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/user";
import { isEmoji, isUuid, postMediaPath } from "@/lib/community-utils";
import { videoEmbedUrl } from "@/lib/lesson-utils";

// Acties in een kanaal. De database (RLS) controleert of je in dit kanaal mag lezen, posten en verwijderen.

const path = (channelId: string) => `/kanalen/${channelId}`;
function text(fd: FormData, key: string, max: number): string {
  return String(fd.get(key) ?? "").trim().slice(0, max);
}

export async function createPost(_prev: { error?: string; ok?: number } | null, fd: FormData): Promise<{ error?: string; ok?: number }> {
  const { supabase, userId } = await requireUser();
  const channelId = text(fd, "channel_id", 40);
  if (!isUuid(channelId)) return { error: "Onbekend kanaal." };
  const body = text(fd, "body", 5000);
  const mediaPath = text(fd, "media_path", 300);
  const videoUrl = text(fd, "video_url", 500);

  let mediaKind = null;
  if (mediaPath) {
    mediaKind = postMediaPath(mediaPath, channelId, userId);
    if (!mediaKind) return { error: "Het bestand hoort niet bij dit kanaal. Upload het opnieuw." };
  }
  if (videoUrl && !videoEmbedUrl(videoUrl, "")) return { error: "Plak een link naar YouTube of Vimeo." };
  if (!body && !mediaPath && !videoUrl) return { error: "Schrijf iets of voeg een foto, video of geluid toe." };

  const { data: ch } = await supabase.from("channels").select("layout").eq("id", channelId).maybeSingle();
  if (ch?.layout === "moodboard") {
    if (!(mediaKind === "afbeelding" || mediaKind === "video" || videoUrl)) return { error: "Voeg een foto of video toe." };
    if (body.length > 280) return { error: "Houd de omschrijving kort (maximaal 280 tekens)." };
  }

  const { error } = await supabase.from("posts").insert({
    channel_id: channelId, body: body || null, media_path: mediaPath || null, media_kind: mediaKind, video_url: videoUrl || null,
  });
  if (error) return { error: error.code === "42501" ? "Je kunt in dit kanaal niet posten." : "Plaatsen lukte niet. Probeer het opnieuw." };
  revalidatePath(path(channelId));
  return { ok: Date.now() };
}

export async function deletePost(fd: FormData) {
  const { supabase } = await requireUser();
  const channelId = text(fd, "channel_id", 40);
  const postId = text(fd, "post_id", 40);
  if (!isUuid(channelId) || !isUuid(postId)) return;
  const { data } = await supabase.from("posts").delete().eq("id", postId).select("media_path");
  const media = data?.[0]?.media_path as string | null | undefined;
  if (media) await supabase.storage.from("lesstof").remove([media]);
  revalidatePath(path(channelId));
}

export async function addComment(fd: FormData) {
  const { supabase } = await requireUser();
  const channelId = text(fd, "channel_id", 40);
  const postId = text(fd, "post_id", 40);
  const body = text(fd, "body", 2000);
  if (!isUuid(channelId) || !isUuid(postId) || !body) return;
  const { error } = await supabase.from("post_comments").insert({ post_id: postId, body });
  if (error) throw new Error("Reageren lukte niet");
  revalidatePath(path(channelId));
}

export async function deleteComment(fd: FormData) {
  const { supabase } = await requireUser();
  const channelId = text(fd, "channel_id", 40);
  const commentId = text(fd, "comment_id", 40);
  if (!isUuid(channelId) || !isUuid(commentId)) return;
  await supabase.from("post_comments").delete().eq("id", commentId);
  revalidatePath(path(channelId));
}

// Emoji aan of uit: staat hij er al van jou, dan gaat hij weg.
export async function toggleReaction(fd: FormData) {
  const { supabase, userId } = await requireUser();
  const channelId = text(fd, "channel_id", 40);
  const postId = text(fd, "post_id", 40);
  const emoji = String(fd.get("emoji") ?? "");
  if (!isUuid(channelId) || !isUuid(postId) || !isEmoji(emoji)) return;
  const { data } = await supabase.from("post_reactions").delete()
    .eq("post_id", postId).eq("user_id", userId).eq("emoji", emoji).select("emoji");
  if (!data?.length) await supabase.from("post_reactions").insert({ post_id: postId, emoji });
  revalidatePath(path(channelId));
}
