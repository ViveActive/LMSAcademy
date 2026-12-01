"use client";

import { useEffect, useRef, useState } from "react";

// YouTube-video met eigen bediening. De knoppen en menu's van YouTube zelf
// (titel, logo, "Video-URL kopiëren", tandwiel) staan uit en een doorzichtige
// laag vangt alle klikken op, zodat niemand via de speler bij YouTube komt.

type YTPlayer = {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(s: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  destroy(): void;
};
type YTNamespace = {
  Player: new (el: HTMLIFrameElement, opts: { events: Record<string, (e: { data: number }) => void> }) => YTPlayer;
};
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;
function loadApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!apiPromise) {
    apiPromise = new Promise((resolve) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prev?.();
        if (window.YT) resolve(window.YT);
      };
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.async = true;
      document.head.appendChild(s);
    });
  }
  return apiPromise;
}

function fmt(s: number): string {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

export default function YouTubePlayer({ src, title, className }: { src: string; title?: string; className?: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [muted, setMuted] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // Speler-URL: knoppen van YouTube uit, API aan.
  const url = (() => {
    const u = new URL(src);
    u.searchParams.set("controls", "0");
    u.searchParams.set("disablekb", "1");
    u.searchParams.set("fs", "0");
    u.searchParams.set("enablejsapi", "1");
    if (typeof window !== "undefined") u.searchParams.set("origin", window.location.origin);
    return u.toString();
  })();

  useEffect(() => {
    let cancelled = false;
    loadApi().then((YT) => {
      if (cancelled || !frame.current) return;
      player.current = new YT.Player(frame.current, {
        events: {
          onReady: () => {
            setReady(true);
            setDuration(player.current?.getDuration() ?? 0);
          },
          onStateChange: (e) => {
            // 1 = speelt, 0 = afgelopen
            setPlaying(e.data === 1);
            if (e.data === 1) setStarted(true);
            if (e.data === 0) setStarted(false);
            setDuration(player.current?.getDuration() ?? 0);
          },
        },
      });
    });
    return () => {
      cancelled = true;
      player.current?.destroy();
      player.current = null;
    };
  }, []);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setTime(player.current?.getCurrentTime() ?? 0), 250);
    return () => clearInterval(t);
  }, [playing]);

  const toggle = () => {
    const p = player.current;
    if (!p) return;
    if (playing) p.pauseVideo();
    else p.playVideo();
  };
  const seek = (v: number) => {
    player.current?.seekTo(v, true);
    setTime(v);
  };
  const toggleMute = () => {
    const p = player.current;
    if (!p) return;
    if (p.isMuted()) p.unMute();
    else p.mute();
    setMuted(!muted);
  };
  const fullscreen = () => {
    const el = wrap.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else el.requestFullscreen?.();
  };

  return (
    <div
      ref={wrap}
      className={`video yt-player${className ? ` ${className}` : ""}${playing ? " is-playing" : ""}`}
      onContextMenu={(e) => e.preventDefault()}
    >
      <iframe
        ref={frame}
        src={url}
        title={title ?? "Video"}
        allow="autoplay; encrypted-media"
        referrerPolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-same-origin allow-presentation"
        tabIndex={-1}
      />
      {/* Vangt alle klikken: niets van YouTube zelf is aan te klikken. */}
      <button type="button" className={`yt-shield${started ? "" : " yt-cover"}`} onClick={toggle} aria-label={playing ? "Pauze" : "Afspelen"}>
        {!playing && <span className="yt-bigplay" aria-hidden>▶</span>}
      </button>
      <div className="yt-bar">
        <button type="button" onClick={toggle} disabled={!ready} aria-label={playing ? "Pauze" : "Afspelen"}>
          {playing ? "❚❚" : "▶"}
        </button>
        <span className="yt-time">{fmt(time)} / {fmt(duration)}</span>
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.5}
          value={Math.min(time, duration || 0)}
          onChange={(e) => seek(Number(e.target.value))}
          disabled={!ready}
          aria-label="Positie"
        />
        <button type="button" onClick={toggleMute} disabled={!ready} aria-label={muted ? "Geluid aan" : "Geluid uit"}>
          {muted ? "🔇" : "🔊"}
        </button>
        <button type="button" onClick={fullscreen} aria-label="Volledig scherm">⛶</button>
      </div>
    </div>
  );
}
