"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { AUDIO_TYPES, MEDIA_TYPES, imageMarkup, lessonFilePath } from "@/lib/admin-utils";

const MAX_MB = { beeld: 10, audio: 50 };

// Uploadt een afbeelding of audiofragment naar de map van de les en zet het in de tekst op de plek van de cursor.
// In de tekst staat het als ![bijschrift](pad); het bijschrift kun je daar aanpassen.
export default function MediaUpload({ lessonId, textareaId }: { lessonId: string; textareaId: string }) {
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function upload(file: File) {
    const ext = MEDIA_TYPES[file.type];
    if (!ext) {
      setStatus({ text: "Kies een afbeelding (jpg, png, webp, gif) of audio (mp3, m4a, wav, ogg).", error: true });
      return;
    }
    const max = file.type in AUDIO_TYPES ? MAX_MB.audio : MAX_MB.beeld;
    if (file.size > max * 1024 * 1024) {
      setStatus({ text: `Het bestand is groter dan ${max} MB.`, error: true });
      return;
    }
    setBusy(true);
    setStatus({ text: "Bezig met uploaden…" });
    const path = lessonFilePath(lessonId, file.name, Date.now(), ext);
    const { error } = await createClient().storage.from("lesstof").upload(path, file, { contentType: file.type });
    setBusy(false);
    if (error) {
      setStatus({ text: `Uploaden lukte niet: ${error.message}`, error: true });
      return;
    }

    const area = document.getElementById(textareaId) as HTMLTextAreaElement | null;
    if (area) {
      const alt = file.name.replace(/\.[a-z0-9]{1,5}$/i, "").replace(/[-_]+/g, " ");
      const at = area.selectionStart ?? area.value.length;
      const before = area.value.slice(0, at).replace(/\s+$/, "");
      const after = area.value.slice(at).replace(/^\s+/, "");
      const insert = imageMarkup(path, alt);
      area.value = [before, insert, after].filter(Boolean).join("\n\n");
      area.focus();
    }
    setStatus({ text: `${file.name} staat in de tekst. Klik op Opslaan om de les te bewaren.` });
  }

  return (
    <div className="image-upload">
      <label className="btn secondary-btn">
        {busy ? "Bezig…" : "Afbeelding of audio invoegen"}
        <input
          type="file"
          accept={Object.keys(MEDIA_TYPES).join(",")}
          disabled={busy}
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void upload(f);
          }}
        />
      </label>
      <span className="note">Het bestand komt op de plek van de cursor. De tekst tussen [ ] is het bijschrift.</span>
      {status && <p className={status.error ? "msg error" : "msg"}>{status.text}</p>}
    </div>
  );
}
