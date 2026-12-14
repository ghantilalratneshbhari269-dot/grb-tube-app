import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';

const TAP_DELAY_MS = 260;

interface PostVideoProps {
  src: string;
  poster?: string;
  onDoubleTap: () => void;
}

export default function PostVideo({ src, poster, onDoubleTap }: PostVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const tapTimerRef = useRef<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(
    () => () => {
      if (tapTimerRef.current !== null) window.clearTimeout(tapTimerRef.current);
    },
    []
  );

  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play().catch(() => setFailed(true));
    } else {
      video.pause();
    }
  };

  const handleSurfaceTap = () => {
    if (tapTimerRef.current !== null) {
      window.clearTimeout(tapTimerRef.current);
      tapTimerRef.current = null;
      onDoubleTap();
      return;
    }
    tapTimerRef.current = window.setTimeout(() => {
      tapTimerRef.current = null;
      togglePlayback();
    }, TAP_DELAY_MS);
  };

  const toggleMute = (event: MouseEvent) => {
    event.stopPropagation();
    const video = videoRef.current;
    const next = !muted;
    setMuted(next);
    if (video) video.muted = next;
  };

  if (failed) {
    return (
      <div className="relative flex h-full w-full items-center justify-center bg-zinc-900 text-center">
        {poster && <img src={poster} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" />}
        <p className="relative text-xs text-zinc-200">यह वीडियो अभी नहीं चल पाया</p>
      </div>
    );
  }

  return (
    <div className="group relative h-full w-full cursor-pointer select-none" onClick={handleSurfaceTap}>
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        playsInline
        loop
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(event) => {
          const { currentTime, duration } = event.currentTarget;
          setProgress(duration ? (currentTime / duration) * 100 : 0);
        }}
        onError={() => setFailed(true)}
        className="h-full w-full object-cover"
      />

      <span
        className={`pointer-events-none absolute inset-0 flex items-center justify-center transition duration-200 ${
          playing ? 'opacity-0 group-hover:opacity-100' : 'opacity-100'
        }`}
      >
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm">
          {playing ? <Pause className="h-6 w-6 fill-white" /> : <Play className="ml-1 h-6 w-6 fill-white" />}
        </span>
      </span>

      <button
        type="button"
        onClick={toggleMute}
        aria-label={muted ? 'Unmute' : 'Mute'}
        className="absolute bottom-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur transition hover:bg-black/80 active:scale-90"
      >
        {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
      </button>

      <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
        <div className="h-full bg-gradient-to-r from-amber-400 to-cyan-400 transition-[width] duration-200" style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}
