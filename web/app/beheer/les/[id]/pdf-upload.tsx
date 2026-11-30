"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { lessonFilePath } from "@/lib/admin-utils";

// Uploadt een pdf rechtstreeks vanuit de browser naar Supabase Storage (bucket "lesstof"),
// zodat grote bestanden niet via de server hoeven. Het pad gaat mee met het formulier.
export default function PdfUpload({ lessonId, current }: { lessonId: string; current: string | null }) {
  const [path, setPath] = useState(current ?? "");
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function upload(file: File) {
    if (file.type !== "application/pdf") {
      setStatus({ text: "Kies een pdf-bestand.", error: true });
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setStatus({ text: "Het bestand is groter dan 50 MB.", error: true });
      return;
    }
    setBusy(true);
    setStatus({ text: "Bezig met uploaden…" });
    const newPath = lessonFilePath(lessonId, file.name, Date.now());
    const { error } = await createClient().storage.from("lesstof").upload(newPath, file, { contentType: "application/pdf" });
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
        id="pdf"
        type="file"
        accept="application/pdf"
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
