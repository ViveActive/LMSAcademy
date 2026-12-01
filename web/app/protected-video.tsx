"use client";

import YouTubePlayer from "./youtube-player";

// Video's afschermen: geen downloadknop, geen rechtermuisknop-menu en geen
// links die de leeromgeving verlaten. Helemaal onmogelijk maken kan geen
// website (een schermopname kan altijd), maar zo is er geen makkelijke route.

type VideoProps = { src: string; className?: string; title?: string };

export function ProtectedVideo({ src, className }: VideoProps) {
  return (
    <video
      src={src}
      controls
      preload="metadata"
      playsInline
      className={className}
      controlsList="nodownload noremoteplayback noplaybackrate"
      disablePictureInPicture
      disableRemotePlayback
      onContextMenu={(e) => e.preventDefault()}
    />
  );
}

// Ingesloten speler (Bunny, YouTube, Vimeo) in een zandbak: de speler mag
// afspelen en schermvullend gaan, maar geen nieuw tabblad openen en de pagina
// niet wegsturen. Klikken op het YouTube-logo of de titel doet dan niets.
export function VideoFrame({ src, title, className }: VideoProps) {
  // YouTube krijgt een eigen bediening: het menu van YouTube zelf
  // (met "Video-URL kopiëren") is anders niet uit te zetten.
  if (src.startsWith("https://www.youtube-nocookie.com/embed/")) {
    return <YouTubePlayer src={src} title={title} className={className} />;
  }
  return (
    <div className={className ? `video ${className}` : "video"} onContextMenu={(e) => e.preventDefault()}>
      <iframe
        src={src}
        title={title ?? "Video"}
        allow="autoplay; encrypted-media; fullscreen"
        allowFullScreen
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-same-origin allow-presentation"
      />
    </div>
  );
}
