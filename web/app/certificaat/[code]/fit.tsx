"use client";

import { useEffect, useRef } from "react";

// Schaalt het A4-certificaat mee met de breedte van het scherm.
export default function Fit({ children }: { children: React.ReactNode }) {
  const wrap = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const w = wrap.current, i = inner.current;
    if (!w || !i) return;
    const fit = () => {
      const s = Math.min(1, w.clientWidth / i.offsetWidth);
      i.style.transform = `scale(${s})`;
      w.style.height = `${i.offsetHeight * s}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(w);
    return () => ro.disconnect();
  }, []);
  return <div ref={wrap} className="cert-wrap"><div ref={inner} className="cert-scale">{children}</div></div>;
}
