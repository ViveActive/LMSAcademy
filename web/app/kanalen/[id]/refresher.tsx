"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Haalt elke 20 seconden nieuwe berichten op zolang het tabblad zichtbaar is en niemand aan het typen is.
export default function Refresher({ seconds = 20 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => {
      const el = document.activeElement;
      const typing = el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && el.type !== "file");
      if (document.visibilityState === "visible" && !typing) router.refresh();
    }, seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds]);
  return null;
}
