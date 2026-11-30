"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { IMAGE_TYPES, slugId } from "@/lib/admin-utils";

// Foto rechtstreeks naar de privé-bucket (map opleidingen/<id>/ of modules/<id>/); het pad gaat mee met het formulier.
export default function CoverUpload({ folder, id, current, name = "cover_path" }: {
  folder: "opleidingen" | "modules" | "toetsen"; id: string; current: string | null; name?: string;
}) {
  const [path, setPath] = useState(current ?? "");
  const [preview, setPreview] = useState<string | null>(null);
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function upload(file: File) {
    const ext = IMAGE_TYPES[file.type];
    if (!ext) return setStatus({ text: "Kies een jpg, png, webp of gif.", error: true });
    if (file.size > 10 * 1024 * 1024) return setStatus({ text: "De afbeelding is groter dan 10 MB.", error: true });
    setBusy(true);
    setStatus({ text: "Bezig met uploaden…" });
    const newPath = `${folder}/${id}/${slugId("foto", String(Date.now()))}.${ext}`;
    const { error } = await createClient().storage.from("lesstof").upload(newPath, file, { contentType: file.type });
    setBusy(false);
    if (error) return setStatus({ text: `Uploaden lukte niet: ${error.message}`, error: true });
    setPath(newPath);
    setPreview(URL.createObjectURL(file));
    setStatus({ text: "Geüpload. Klik op Opslaan om de foto te bewaren." });
  }

  return (
    <div>
      <input type="hidden" name={name} value={path} />
      {/* eslint-disable-next-line @next/next/no-img-element -- lokale voorvertoning */}
      {preview && <img src={preview} alt="" className="cover-preview" />}
      <p className="muted small">{path ? `Huidige foto: ${path.split("/").pop()}` : "Nog geen foto."}</p>
      <div className="lesson-actions">
        <input type="file" accept={Object.keys(IMAGE_TYPES).join(",")} disabled={busy}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); }} />
        {path && (
          <button type="button" className="link danger" onClick={() => { setPath(""); setPreview(null); setStatus({ text: "Klik op Opslaan om de foto te verwijderen." }); }}>
            Foto weghalen
          </button>
        )}
      </div>
      {status && <p className={status.error ? "msg error" : "msg"}>{status.text}</p>}
    </div>
  );
}
