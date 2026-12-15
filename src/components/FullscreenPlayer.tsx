import { useEffect, useState } from 'react';
import { ChevronDown, Loader2, ListMusic, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import type { PlayerTrack, FeedItem } from '@/lib/youtube';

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

  useEffect(() => {
    attachVideoSurface(surfaceEl);
    return () => attachVideoSurface(null);
  }, [surfaceEl, attachVideoSurface]);

  const isError = status === 'error';
  const isLoading = status === 'loading';

  return (
    <div role="dialog" aria-modal="true" aria-label="Music player" className="fixed inset-0 z-[60] flex flex-col bg-black">
      <header className="flex items-center justify-between gap-3 px-3 py-3">
        <button
          type="button"
          onClick={onMinimize}
          aria-label="Minimize player"
          className="rounded-full p-2 text-white transition hover:bg-white/10 active:scale-95"
        >
          <ChevronDown className="h-6 w-6" />
        </button>
        <p className="text-xs font-bold text-zinc-300">अभी चल रहा है</p>
        <span className="w-10" aria-hidden="true" />
      </header>

      <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden bg-zinc-950">
        <div ref={setSurfaceEl} className="hidden" />
        <img
          src={track.thumbnail || `https://i.ytimg.com/vi/${track.id ?? ''}/hqdefault.jpg`}
          alt={track.title}
          className={`h-full w-full object-cover transition-opacity duration-300 ${isError ? 'opacity-30' : 'opacity-95'}`}
        />

        {!isError && (
          <button
            type="button"
            onClick={() => window.open(`https://www.youtube.com/watch?v=${track.id ?? ''}`, '_blank')}
            className="absolute bottom-2.5 right-2.5 rounded-full bg-black/75 px-3 py-1 text-[10px] font-bold text-white backdrop-blur-sm transition hover:bg-red-600 active:scale-95"
          >
            YouTube वीडियो देखें
          </button>
        )}

        {isError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/60">
            <p className="rounded bg-black/80 px-3 py-1.5 text-[11px] text-zinc-200">यह गाना सीधे MP3 में नहीं मिला</p>
            <button
              type="button"
              onClick={() => window.open(`https://www.youtube.com/watch?v=${track.id ?? ''}`, '_blank')}
              className="rounded-full bg-red-600 px-4 py-1.5 text-[11px] font-bold text-white transition hover:bg-red-700 active:scale-95"
            >
              YouTube पर देखें
            </button>
          </div>
        )}

        {isLoading && !isError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/50">
            <Loader2 className="h-8 w-8 animate-spin text-cyan-300" />
            <p className="text-[11px] text-zinc-200">गाना लोड हो रहा है...</p>
          </div>
        )}
      </div>

      <div className="space-y-1 px-4 pt-4">
        <p className="line-clamp-2 text-sm font-bold leading-snug text-white">{track.title}</p>
        <p className="truncate text-xs text-zinc-400">{track.channel}</p>
      </div>

      <div className="flex items-center justify-center gap-8 py-4">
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
          onClick={onToggle}
          aria-label={isPlaying ? 'Pause' : 'Play'}
          className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-black shadow-lg transition hover:scale-105 active:scale-95"
        >
          {isLoading ? (
            <Loader2 className="h-8 w-8 animate-spin" />
          ) : isPlaying ? (
            <Pause className="h-8 w-8 fill-black" />
          ) : (
            <Play className="ml-1 h-8 w-8 fill-black" />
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
