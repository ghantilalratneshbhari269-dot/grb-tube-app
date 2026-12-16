import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Loader2, ListMusic, Pause, Play, SkipBack, SkipForward, Tv, Music } from 'lucide-react';
import type { PlayerTrack, FeedItem } from '@/lib/youtube';

declare global {
  interface Window {
    __GRB_VIDEO_MODE__?: boolean;
  }
}

interface FullscreenPlayerProps {
  track: PlayerTrack;
  upNext: FeedItem[];
  queueLoading: boolean;
  status: 'idle' | 'loading' | 'ready' | 'error';
  isPlaying: boolean;
  canSkip: boolean;
  onToggle: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onPlayFromQueue: (item: FeedItem) => void;
  onMinimize: () => void;
  attachVideoSurface: (el: HTMLDivElement | null) => void;
}

export default function FullscreenPlayer({
  track,
  upNext,
  queueLoading,
  status,
  isPlaying,
  canSkip,
  onToggle,
  onPrevious,
  onNext,
  onPlayFromQueue,
  onMinimize,
  attachVideoSurface,
}: FullscreenPlayerProps) {
  const [surfaceEl, setSurfaceEl] = useState<HTMLDivElement | null>(null);
  const [videoMode, setVideoMode] = useState(true);
  const videoModeRef = useRef(videoMode);
  const isPlayingRef = useRef(isPlaying);
  const onToggleRef = useRef(onToggle);

  window.__GRB_VIDEO_MODE__ = videoMode;

  useEffect(() => {
    videoModeRef.current = videoMode;
    window.__GRB_VIDEO_MODE__ = videoMode;
  }, [videoMode]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    onToggleRef.current = onToggle;
  }, [onToggle]);

  useEffect(() => {
    attachVideoSurface(videoMode ? null : surfaceEl);
    return () => attachVideoSurface(null);
  }, [surfaceEl, videoMode, attachVideoSurface]);

  // Keep background audio strictly paused whenever videoMode is active
  useEffect(() => {
    if (videoMode && isPlaying) {
      onToggle();
    }
  }, [videoMode, isPlaying, track.id, onToggle]);

  // When minimizing fullscreen player, switch to audio mode so music keeps playing in mini-player
  const handleMinimize = () => {
    if (videoMode) {
      window.__GRB_VIDEO_MODE__ = false;
      setVideoMode(false);
      if (!isPlaying) {
        onToggle();
      }
    }
    onMinimize();
  };

  useEffect(() => {
    const switchToBackgroundAudio = () => {
      if (videoModeRef.current) {
        window.__GRB_VIDEO_MODE__ = false;
        setVideoMode(false);
        if (!isPlayingRef.current) {
          onToggleRef.current();
        }
      } else if (!isPlayingRef.current) {
        onToggleRef.current();
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        switchToBackgroundAudio();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('grb-power-lock', switchToBackgroundAudio);
    return () => {
      window.__GRB_VIDEO_MODE__ = false;
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('grb-power-lock', switchToBackgroundAudio);
    };
  }, []);

  const isError = status === 'error';
  const isLoading = status === 'loading';

  return (
    <div role="dialog" aria-modal="true" aria-label="GRB Tube Player" className="fixed inset-0 z-[60] flex flex-col bg-black">
      <header className="flex items-center justify-between gap-2 px-3 py-2.5">
        <button
          type="button"
          onClick={handleMinimize}
          aria-label="Minimize player"
          className="rounded-full p-2 text-white transition hover:bg-white/10 active:scale-95"
        >
          <ChevronDown className="h-6 w-6" />
        </button>

        <div className="flex items-center gap-1 rounded-full border border-[#2a2a2a] bg-[#141414] p-0.5">
          <button
            type="button"
            onClick={() => {
              window.__GRB_VIDEO_MODE__ = true;
              setVideoMode(true);
              if (isPlaying) onToggle();
            }}
            className={`flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition ${
              videoMode ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Tv className="h-3 w-3" /> वीडियो
          </button>
          <button
            type="button"
            onClick={() => {
              window.__GRB_VIDEO_MODE__ = false;
              setVideoMode(false);
              if (!isPlaying) onToggle();
            }}
            className={`flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition ${
              !videoMode ? 'bg-cyan-400 text-black' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Music className="h-3 w-3" /> ऑडियो
          </button>
        </div>

        <span className="w-10" aria-hidden="true" />
      </header>

      <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden bg-black">
        {videoMode && track.id ? (
          <iframe
            key={track.id}
            src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(track.id)}?autoplay=1&playsinline=1&rel=0&modestbranding=1&controls=1`}
            title={track.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            className="h-full w-full border-0 bg-black"
          />
        ) : (
          <>
            <img
              src={track.thumbnail || `https://i.ytimg.com/vi/${track.id ?? ''}/hqdefault.jpg`}
              alt={track.title}
              className={`h-full w-full object-cover transition-opacity duration-300 ${isError ? 'opacity-30' : 'opacity-90'}`}
            />

            <div ref={setSurfaceEl} className="absolute inset-0 z-10 h-full w-full" />

            {isError && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-black/75 px-4 text-center">
                <p className="text-xs font-semibold text-zinc-200">यह गाना अभी लोड नहीं हो पाया</p>
                <button
                  type="button"
                  onClick={onNext}
                  className="rounded-full bg-cyan-400 px-4 py-1.5 text-[11px] font-bold text-black transition active:scale-95"
                >
                  अगला गाना चलाएँ
                </button>
              </div>
            )}

            {isLoading && !isError && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-black/55">
                <Loader2 className="h-8 w-8 animate-spin text-cyan-300" />
                <p className="text-[11px] text-zinc-200">ऑडियो लोड हो रहा है...</p>
              </div>
            )}
          </>
        )}
      </div>

      <div className="space-y-1 px-4 pt-3">
        <p className="line-clamp-2 text-sm font-bold leading-snug text-white">{track.title}</p>
        <p className="truncate text-xs text-zinc-400">{track.channel}</p>
      </div>

      <div className="flex items-center justify-center gap-8 py-3">
        <button
          type="button"
          onClick={onPrevious}
          disabled={!canSkip}
          aria-label="Previous track"
          className="rounded-full p-3 text-white transition hover:bg-white/10 disabled:opacity-30 active:scale-95"
        >
          <SkipBack className="h-7 w-7 fill-white" />
        </button>
        <button
          type="button"
          onClick={() => {
            if (videoMode) {
              window.__GRB_VIDEO_MODE__ = false;
              setVideoMode(false);
              if (!isPlaying) onToggle();
            } else {
              onToggle();
            }
          }}
          aria-label={isPlaying ? 'Pause' : 'Play'}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-black shadow-lg transition hover:scale-105 active:scale-95"
        >
          {isLoading && !videoMode ? (
            <Loader2 className="h-7 w-7 animate-spin" />
          ) : isPlaying && !videoMode ? (
            <Pause className="h-7 w-7 fill-black" />
          ) : (
            <Play className="ml-1 h-7 w-7 fill-black" />
          )}
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={!canSkip}
          aria-label="Next track"
          className="rounded-full p-3 text-white transition hover:bg-white/10 disabled:opacity-30 active:scale-95"
        >
          <SkipForward className="h-7 w-7 fill-white" />
        </button>
      </div>

      <section aria-label="Up Next / अगला गाना" className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        <h2 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-white">
          <ListMusic className="h-3.5 w-3.5 text-cyan-300" /> Up Next / अगला गाना
        </h2>
        {queueLoading && (
          <p className="mb-2 flex items-center gap-1.5 text-[10px] text-cyan-300">
            <Loader2 className="h-3 w-3 animate-spin" /> मिलते-जुलते गाने जोड़े जा रहे हैं...
          </p>
        )}
        <ul className="space-y-2">
          {upNext.length === 0 && !queueLoading && (
            <li className="py-3 text-center text-[11px] text-zinc-500">आगे के गाने अपने आप जुड़ते रहेंगे।</li>
          )}
          {upNext.map((item, index) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onPlayFromQueue(item)}
                className="group flex w-full items-center gap-3 rounded-xl border border-[#1f1f1f] bg-[#111] p-2 text-left transition hover:border-[#333] active:scale-[0.99]"
              >
                <span className="relative h-12 w-20 shrink-0 overflow-hidden rounded-lg bg-[#222]">
                  <img src={`https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`} alt="" loading="lazy" className="h-full w-full object-cover" />
                  {index === 0 && (
                    <span className="absolute bottom-0.5 right-0.5 rounded bg-cyan-400 px-1 text-[8px] font-black text-black">अगला</span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 block text-[11px] font-semibold leading-snug text-white">{item.title}</span>
                  <span className="mt-0.5 block truncate text-[10px] text-zinc-500">{item.channel}</span>
                </span>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition group-hover:bg-cyan-400 group-hover:text-black">
                  <Play className="h-3 w-3 fill-current" />
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
