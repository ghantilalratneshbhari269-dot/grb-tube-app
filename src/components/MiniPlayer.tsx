import { Loader2, Music2, Pause, Play, SkipBack, SkipForward, X } from 'lucide-react';
import type { PlayerTrack } from '@/lib/youtube';
import type { PlaybackStatus } from '@/context/playerContext';

interface MiniPlayerProps {
  track: PlayerTrack | null;
  status: PlaybackStatus;
  isPlaying: boolean;
  canSkip: boolean;
  onToggle: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onClose: () => void;
  onExpand: () => void;
}

export default function MiniPlayer({
  track,
  status,
  isPlaying,
  canSkip,
  onToggle,
  onPrevious,
  onNext,
  onClose,
  onExpand,
}: MiniPlayerProps) {
  if (!track) return null;

  const isError = status === 'error';
  const isLoading = status === 'loading';

  let subtitle = track.channel;
  if (isLoading) subtitle = 'लोड हो रहा है...';
  if (isError) subtitle = 'यह गाना अभी नहीं चल पाया';

  return (
    <div className="absolute inset-x-0 bottom-16 z-40 flex items-center gap-3 border-t border-[#262626] bg-[#141414]/95 px-3 py-2 backdrop-blur">
      <button type="button" onClick={onExpand} aria-label="Open full screen player" className="flex min-w-0 flex-1 items-center gap-3 text-left">
        {track.thumbnail ? (
          <img src={track.thumbnail} alt="" className="h-10 w-10 shrink-0 rounded border border-[#333] object-cover" />
        ) : (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-[#333] bg-[#1f1a0c]">
            <Music2 className="h-4 w-4 text-brand-gold" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-bold text-white">{track.title}</p>
          <p className={`truncate text-[10px] ${isError ? 'text-red-400' : 'text-zinc-400'}`}>{subtitle}</p>
        </div>
      </button>
      <div className="flex shrink-0 items-center">
        <button
          type="button"
          onClick={onPrevious}
          disabled={!canSkip}
          aria-label="Previous track"
          className="rounded-full p-2 text-white transition hover:bg-white/10 disabled:opacity-30 active:scale-95"
        >
          <SkipBack className="h-4 w-4 fill-white" />
        </button>
        <button
          type="button"
          onClick={onToggle}
          disabled={isLoading || isError}
          aria-label={isPlaying ? 'Pause' : 'Play'}
          className="rounded-full p-2 text-white transition hover:bg-white/10 disabled:opacity-40 active:scale-95"
        >
          {isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : isPlaying ? (
            <Pause className="h-5 w-5 fill-white" />
          ) : (
            <Play className="h-5 w-5 fill-white" />
          )}
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={!canSkip}
          aria-label="Next track"
          className="rounded-full p-2 text-white transition hover:bg-white/10 disabled:opacity-30 active:scale-95"
        >
          <SkipForward className="h-4 w-4 fill-white" />
        </button>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close player"
        className="rounded-full p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white active:scale-95"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
