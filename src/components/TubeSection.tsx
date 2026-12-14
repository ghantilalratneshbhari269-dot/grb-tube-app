import { useEffect, useRef } from 'react';
import { Loader2, RotateCw } from 'lucide-react';
import UpNextPanel from '@/components/UpNextPanel';
import VideoCard from '@/components/VideoCard';
import { FEED_CATEGORIES, DEFAULT_FEED_QUERY } from '@/data/feed';
import { useVideoFeed } from '@/hooks/useVideoFeed';
import { usePlayer } from '@/context/playerContext';
import type { SearchSort } from '@/lib/youtube';

interface TubeSectionProps {
  query: string;
  sort: SearchSort;
  onSelectQuery: (query: string) => void;
}

export default function TubeSection({ query, sort, onSelectQuery }: TubeSectionProps) {
  const { items, source, retry, hasMore, loadingMore, loadMore } = useVideoFeed(query, sort);
  const player = usePlayer();
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const target = loadMoreRef.current;
    if (!target || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) loadMore();
      },
      { rootMargin: '640px 0px' }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, loadMore]);

  return (
    <div>
      <div className="no-scrollbar sticky top-0 z-30 flex gap-2 overflow-x-auto bg-[#080808] px-3 py-2.5">
        {FEED_CATEGORIES.map((category) => {
          const isActive = category.query === query;
          return (
            <button
              key={category.label}
              type="button"
              onClick={() => onSelectQuery(category.query)}
              aria-pressed={isActive}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs transition active:scale-95 ${
                isActive ? 'bg-white font-bold text-black' : 'bg-[#222] text-zinc-300 hover:bg-[#2c2c2c]'
              }`}
            >
              {category.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-4 px-2 pb-4 pt-1">
        {player.track && (
          <UpNextPanel
            nowPlaying={player.track}
            upNext={player.upNext}
            queueLoading={player.queueLoading}
            onPlay={(item) => player.play(item, items)}
          />
        )}
        {source === 'loading' && (
          <div className="flex flex-col items-center gap-2 py-12 text-xs text-zinc-400">
            <Loader2 className="h-6 w-6 animate-spin text-red-500" />
            <p>लाइव गाने लोड हो रहे हैं...</p>
          </div>
        )}

        {source === 'curated' && query === DEFAULT_FEED_QUERY && (
          <button
            type="button"
            onClick={retry}
            className="mx-auto flex items-center gap-1.5 rounded-full border border-[#2a2a2a] bg-[#141414] px-3 py-1.5 text-[10px] font-semibold text-zinc-400 transition hover:bg-[#1a1a1a] active:scale-95"
          >
            <RotateCw className="h-3 w-3" />
            लाइव नतीजे देखें
          </button>
        )}

        {source !== 'loading' &&
          items.map((item) => (
            <VideoCard key={item.id} item={item} onPlay={(picked) => player.play(picked, items)} />
          ))}

        {source !== 'loading' && hasMore && (
          <div ref={loadMoreRef} className="flex min-h-14 items-center justify-center text-[10px] text-zinc-500">
            {loadingMore ? (
              <span className="flex items-center gap-1.5 text-cyan-300">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> और गाने लोड हो रहे हैं...
              </span>
            ) : (
              <span>और गाने लाने के लिए नीचे स्क्रॉल करें</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
