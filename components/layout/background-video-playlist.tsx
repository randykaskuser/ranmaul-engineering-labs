"use client";

import { useState, useRef, useEffect } from "react";

interface BackgroundVideoPlaylistProps {
  videos: string[];
  poster?: string;
  className?: string;
  opacity?: number;
}

// Small screens and reduced motion keep the poster and never load a clip.
const VIDEO_MEDIA_QUERY = "(min-width: 768px) and (prefers-reduced-motion: no-preference)";

function prefersSavedData() {
  // TypeScript's DOM types do not include the Network Information API.
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  return connection?.saveData === true;
}

// Muted background clips, played in turn. The first render has only the poster.
// A clip loads near the viewport and pauses when the section leaves it.
export function BackgroundVideoPlaylist({
  videos,
  poster,
  className = "",
  opacity = 0.2
}: BackgroundVideoPlaylistProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [hasSource, setHasSource] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const handleVideoEnded = () => {
    setCurrentIndex((prevIndex) => (prevIndex + 1) % videos.length);
  };

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const media = window.matchMedia(VIDEO_MEDIA_QUERY);
    let isNear = false;

    const update = () => {
      const isAllowed = media.matches && !prefersSavedData();
      setHasSource((prev) => isAllowed && (prev || isNear));
      setIsPlaying(isAllowed && isNear);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        isNear = entry.isIntersecting;
        update();
      },
      { rootMargin: "200px" },
    );
    observer.observe(video);
    media.addEventListener("change", update);

    return () => {
      observer.disconnect();
      media.removeEventListener("change", update);
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (isPlaying) {
      // Also runs when currentIndex changes, to play the new video
      video.play().catch(error => {
        console.log("Autoplay prevented or interrupted:", error);
      });
    } else if (hasSource) {
      video.pause();
    } else if (video.currentSrc) {
      // Removing src does not unload the clip. load() stops it and shows the poster again.
      video.load();
    }
  }, [currentIndex, hasSource, isPlaying]);

  return (
    <div className={`absolute inset-0 z-0 pointer-events-none ${className}`} style={{ opacity }}>
      <video
        ref={videoRef}
        src={hasSource ? videos[currentIndex] : undefined}
        onEnded={handleVideoEnded}
        preload="none"
        loop={videos.length === 1}
        muted
        playsInline
        className="h-full w-full object-cover transition-opacity duration-1000"
        poster={poster}
      />
    </div>
  );
}
