"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { AUDIO_TYPES, IMAGE_TYPES, lessonFilePath } from "@/lib/admin-utils";

// Het hoofdbestand van een les (pdf, afbeelding of audio), rechtstreeks vanuit de browser naar
// Supabase Storage (bucket "lesstof"), zodat grote bestanden niet via de server hoeven.
// Het pad gaat mee met het formulier.
const TYPES: Record<string, { ext: string; maxMb: number }> = {
  "application/pdf": { ext: "pdf", maxMb: 50 },
  ...Object.fromEntries(Object.entries(IMAGE_TYPES).map(([t, ext]) => [t, { ext, maxMb: 10 }])),
  ...Object.fromEntries(Object.entries(AUDIO_TYPES).map(([t, ext]) => [t, { ext, maxMb: 50 }])),
};

export default function FileUpload({ lessonId, current }: { lessonId: string; current: string | null }) {
  const [path, setPath] = useState(current ?? "");
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function upload(file: File) {
    const type = TYPES[file.type];
    if (!type) {
      setStatus({ text: "Kies een pdf, een afbeelding (jpg, png, webp, gif) of audio (mp3, m4a, wav, ogg).", error: true });
      return;
    }
    if (file.size > type.maxMb * 1024 * 1024) {
      setStatus({ text: `Het bestand is groter dan ${type.maxMb} MB.`, error: true });
      return;
    }
    setBusy(true);
    setStatus({ text: "Bezig met uploaden…" });
    const newPath = lessonFilePath(lessonId, file.name, Date.now(), type.ext);
    const { error } = await createClient().storage.from("lesstof").upload(newPath, file, { contentType: file.type });
    setBusy(false);
    if (error) {
      setStatus({ text: `Uploaden lukte niet: ${error.message}`, error: true });
      return;
    }
    setPath(newPath);
    setStatus({ text: `${file.name} is geüpload. Klik op Opslaan om het aan de les te koppelen.` });
  }

  return (
    <div>
      <input type="hidden" name="file_path" value={path} />
      <p className="muted small">{path ? `Huidig bestand: ${path.split("/").pop()}` : "Nog geen bestand."}</p>
      <input
        id="bestand"
        type="file"
        accept={Object.keys(TYPES).join(",")}
        disabled={busy}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void upload(f);
        }}
      />
      {status && <p className={status.error ? "msg error" : "msg"}>{status.text}</p>}
    </div>
  );
}
