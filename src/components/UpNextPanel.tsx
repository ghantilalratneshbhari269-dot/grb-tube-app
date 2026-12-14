import { ListMusic, Loader2, Music2 } from 'lucide-react';
import type { FeedItem, PlayerTrack } from '@/lib/youtube';

interface UpNextPanelProps {
  nowPlaying: PlayerTrack | null;
  upNext: FeedItem[];
  queueLoading: boolean;
  onPlay: (item: FeedItem) => void;
}

const MAX_VISIBLE = 8;

export default function UpNextPanel({ nowPlaying, upNext, queueLoading, onPlay }: UpNextPanelProps) {
  if (!nowPlaying) return null;

  return (
    <section aria-label="Up Next" className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-3">
      <header className="mb-2 flex items-center justify-between">
        <h2 className="flex items-center gap-1.5 text-xs font-bold text-white">
          <ListMusic className="h-3.5 w-3.5 text-cyan-300" /> Up Next / अगला गाना
        </h2>
        <p className="truncate pl-2 text-[10px] text-zinc-500">
          {upNext.length > 0 ? `अगला: ${upNext[0].title}` : queueLoading ? 'नए गाने खोजे जा रहे हैं...' : 'कतार खाली'}
        </p>
      </header>
      {queueLoading && (
        <p className="mb-2 flex items-center gap-1.5 text-[10px] text-cyan-300">
          <Loader2 className="h-3 w-3 animate-spin" /> मिलते-जुलते गाने जोड़े जा रहे हैं...
        </p>
      )}
      <ul className="space-y-1">
        {upNext.length === 0 && !queueLoading && (
          <li className="py-3 text-center text-[11px] text-zinc-500">आगे के गाने अपने आप जुड़ते रहेंगे।</li>
        )}
        {upNext.slice(0, MAX_VISIBLE).map((item, index) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onPlay(item)}
              className="group flex w-full items-center gap-3 rounded-lg p-1.5 text-left transition hover:bg-white/5 active:scale-[0.99]"
            >
              <span className="relative h-11 w-16 shrink-0 overflow-hidden rounded-md bg-[#222]">
                {'thumbnail' in item && item.thumbnail ? (
                  <img src={item.thumbnail} alt="" loading="lazy" className="h-full w-full object-cover" />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-zinc-500">
                    <Music2 className="h-4 w-4" />
                  </span>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold text-white group-hover:text-cyan-200">{item.title}</span>
                <span className="block truncate text-[10px] text-zinc-500">{item.channel}</span>
              </span>
              {index === 0 && (
                <span className="shrink-0 rounded-full bg-cyan-400/15 px-2 py-0.5 text-[9px] font-bold text-cyan-300">
                  अगला
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
