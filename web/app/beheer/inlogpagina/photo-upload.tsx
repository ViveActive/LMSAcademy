"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

// Achtergrondfoto naar de openbare bucket (map inloggen/); het pad gaat mee met het formulier.
export default function PhotoUpload({ current, currentUrl }: { current: string; currentUrl: string | null }) {
  const [path, setPath] = useState(current);
  const [preview, setPreview] = useState<string | null>(currentUrl);
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function upload(file: File) {
    const ext = TYPES[file.type];
    if (!ext) return setStatus({ text: "Kies een jpg, png of webp.", error: true });
    if (file.size > 10 * 1024 * 1024) return setStatus({ text: "De foto is groter dan 10 MB.", error: true });
    setBusy(true);
    setStatus({ text: "Bezig met uploaden…" });
    const newPath = `inloggen/achtergrond-${Date.now()}.${ext}`;
    const { error } = await createClient().storage.from("publiek").upload(newPath, file, { contentType: file.type });
    setBusy(false);
    if (error) return setStatus({ text: `Uploaden lukte niet: ${error.message}`, error: true });
    setPath(newPath);
    setPreview(URL.createObjectURL(file));
    setStatus({ text: "Geüpload. Klik op Opslaan om de foto te gebruiken." });
  }

  return (
    <div>
      <input type="hidden" name="login_photo" value={path} />
      {/* eslint-disable-next-line @next/next/no-img-element -- voorvertoning */}
      {preview && path && <img src={preview} alt="" className="cover-preview" />}
      {!path && <p className="muted small">Nog geen foto: de pagina heeft een donkerblauwe achtergrond.</p>}
      <div className="lesson-actions">
        <input type="file" accept={Object.keys(TYPES).join(",")} disabled={busy}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); }} />
        {path && (
          <button type="button" className="link danger" onClick={() => { setPath(""); setPreview(null); setStatus({ text: "Klik op Opslaan om de foto weg te halen." }); }}>
            Foto weghalen
          </button>
        )}
      </div>
      <p className="note">Liggende foto, bij voorkeur minstens 1920 pixels breed. Links komt de tekst over de foto heen.</p>
      {status && <p className={status.error ? "msg error" : "msg"}>{status.text}</p>}
    </div>
  );
}
