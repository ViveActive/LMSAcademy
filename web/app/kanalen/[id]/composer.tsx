"use client";

import { useActionState, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { MEDIA_LABEL, POST_MEDIA, type MediaKind } from "@/lib/community-utils";
import { createPost } from "../actions";

// Nieuw bericht: tekst, plus een foto, video of geluid (rechtstreeks naar de opslag) of een YouTube/Vimeo-link.
export default function Composer({ channelId, userId, placeholder, moodboard = false }: { channelId: string; userId: string; placeholder: string; moodboard?: boolean }) {
  const types = moodboard ? Object.fromEntries(Object.entries(POST_MEDIA).filter(([, t]) => t.kind !== "audio")) : POST_MEDIA;
  const form = useRef<HTMLFormElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [media, setMedia] = useState<{ path: string; kind: MediaKind; preview: string } | null>(null);
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [showLink, setShowLink] = useState(false);
  const [state, action, pending] = useActionState(async (prev: Awaited<ReturnType<typeof createPost>> | null, fd: FormData) => {
    const result = await createPost(prev, fd);
    if (result.ok) {
      form.current?.reset();
      setMedia(null);
      setStatus(null);
      setShowLink(false);
    }
    return result;
  }, null);

  async function upload(file: File) {
    const type = types[file.type];
    if (!type) return setStatus({ text: moodboard ? "Kies een foto (jpg, png, webp, gif) of video (mp4, mov, webm)." : "Kies een foto (jpg, png, webp, gif), video (mp4, mov, webm) of geluid (mp3, m4a, wav, ogg).", error: true });
    if (file.size > type.max) {
      return setStatus({
        text: type.kind === "video"
          ? "Deze video is groter dan 50 MB. Zet hem op YouTube of Vimeo en plak de link."
          : `Dit bestand is groter dan ${type.max / 1024 / 1024} MB.`,
        error: true,
      });
    }
    setBusy(true);
    setStatus({ text: "Bezig met uploaden…" });
    const path = `kanalen/${channelId}/${userId}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${type.ext}`;
    const { error } = await createClient().storage.from("lesstof").upload(path, file, { contentType: file.type });
    setBusy(false);
    if (error) return setStatus({ text: `Uploaden lukte niet: ${error.message}`, error: true });
    setMedia({ path, kind: type.kind, preview: URL.createObjectURL(file) });
    setStatus(null);
  }

  return (
    <form ref={form} action={action} className="card composer">
      <input type="hidden" name="channel_id" value={channelId} />
      <input type="hidden" name="media_path" value={media?.path ?? ""} />
      <textarea name="body" rows={moodboard ? 2 : 3} maxLength={moodboard ? 280 : 5000} placeholder={placeholder} aria-label={moodboard ? "Korte omschrijving" : "Bericht"} />

      {media && (
        <div className="composer-media">
          {media.kind === "afbeelding" && (
            // eslint-disable-next-line @next/next/no-img-element -- lokale voorvertoning
            <img src={media.preview} alt="" />
          )}
          {media.kind === "video" && <video src={media.preview} controls />}
          {media.kind === "audio" && <audio src={media.preview} controls />}
          <button type="button" className="link danger" onClick={() => { setMedia(null); if (fileInput.current) fileInput.current.value = ""; }}>
            {MEDIA_LABEL[media.kind]} weghalen
          </button>
        </div>
      )}
      {showLink && (
        <input name="video_url" type="url" placeholder="Link naar YouTube of Vimeo" aria-label="Videolink" className="composer-link" />
      )}

      <div className="composer-bar">
        <label className="attach" title={moodboard ? "Foto of video toevoegen" : "Foto, video of geluid toevoegen"}>
          <input ref={fileInput} type="file" hidden disabled={busy || pending}
            accept={Object.keys(types).join(",")}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); }} />
          <span aria-hidden="true">📎</span> {moodboard ? "Foto of video" : "Foto, video of geluid"}
        </label>
        {!showLink && (
          <button type="button" className="link" onClick={() => setShowLink(true)}>▶ Videolink</button>
        )}
        <button type="submit" disabled={busy || pending}>{pending ? "Plaatsen…" : "Plaatsen"}</button>
      </div>
      {(status || state?.error) && (
        <p className={status?.error || state?.error ? "msg error" : "msg"}>{status?.text ?? state?.error}</p>
      )}
    </form>
  );
}
