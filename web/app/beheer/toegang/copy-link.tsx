"use client";

import { useState } from "react";

export default function CopyLink({ url }: { url: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="copy-link">
      <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label="Aanmeldlink" />
      <button type="button" className="secondary" onClick={async () => {
        try { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 2000); } catch { /* selecteren werkt nog */ }
      }}>{done ? "Gekopieerd" : "Kopieer"}</button>
    </div>
  );
}
