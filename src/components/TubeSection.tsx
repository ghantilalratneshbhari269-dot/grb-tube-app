import { useEffect, useRef, useState, type TouchEvent } from 'react';
import { Loader2, RefreshCw, RotateCw } from 'lucide-react';
import UpNextPanel from '@/components/UpNextPanel';
import VideoCard from '@/components/VideoCard';
import {
  FEED_CATEGORIES,
  DEFAULT_FEED_QUERY,
  BHOJPURI_FRESH_MIXES,
  HINDI_FRESH_MIXES,
  isHindiQuery,
  pickNextFreshQuery,
} from '@/data/feed';
import { useVideoFeed } from '@/hooks/useVideoFeed';
import { usePlayer } from '@/context/playerContext';
import type { SearchSort } from '@/lib/youtube';

interface TubeSectionProps {
  query: string;
  sort: SearchSort;
  onSelectQuery: (query: string) => void;
}

const PULL_THRESHOLD = 72;

export default function TubeSection({ query, sort, onSelectQuery }: TubeSectionProps) {
  const { items, source, retry, hasMore, loadingMore, loadMore } = useVideoFeed(query, sort);
  const player = usePlayer();
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const isBhojpuriMix = query === DEFAULT_FEED_QUERY || BHOJPURI_FRESH_MIXES.includes(query);
  const isHindiMix = HINDI_FRESH_MIXES.includes(query);
  const isMixFeed = isBhojpuriMix || isHindiMix;

  useEffect(() => {
    if (source !== 'loading') {
      setRefreshing(false);
    }
  }, [source, query]);

  useEffect(() => {
    const target = loadMoreRef.current;
    if (!target || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) loadMore();
      },
      { rootMargin: '800px 0px' }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, loadMore, items.length]);

  const triggerFreshRefresh = () => {
    setRefreshing(true);
    if (isMixFeed) {
      const nextQuery = pickNextFreshQuery(query);
      onSelectQuery(nextQuery);
    } else if (isHindiQuery(query)) {
      onSelectQuery(pickNextFreshQuery('Bollywood New Songs 2026'));
    } else {
      retry();
    }
  };

  const isAtScrollTop = () => {
    const parentMain = containerRef.current?.closest('main');
    if (parentMain) return parentMain.scrollTop <= 2;
    return window.scrollY <= 2;
  };

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (!isAtScrollTop() || refreshing) {
      touchStartYRef.current = null;
      return;
    }
    touchStartYRef.current = event.touches[0]?.clientY ?? null;
  };

  const handleTouchMove = (event: TouchEvent<HTMLDivElement>) => {
    if (touchStartYRef.current === null || refreshing) return;
    if (!isAtScrollTop()) {
      touchStartYRef.current = null;
      setPullDistance(0);
      return;
    }
    const currentY = event.touches[0]?.clientY ?? touchStartYRef.current;
    const delta = currentY - touchStartYRef.current;
    if (delta > 0) {
      setPullDistance(Math.min(delta * 0.55, 110));
    } else {
      setPullDistance(0);
    }
  };

  const handleTouchEnd = () => {
    if (pullDistance >= PULL_THRESHOLD && !refreshing) {
      triggerFreshRefresh();
    }
    touchStartYRef.current = null;
    setPullDistance(0);
  };

  return (
    <div
      ref={containerRef}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {(pullDistance > 8 || refreshing) && (
        <div
          style={{ height: refreshing ? 44 : Math.max(28, pullDistance) }}
          className="flex items-center justify-center gap-2 overflow-hidden bg-[#111] text-[11px] font-semibold text-cyan-300 transition-all"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing || pullDistance >= PULL_THRESHOLD ? 'animate-spin' : ''}`} />
          <span>
            {refreshing
              ? isHindiQuery(query)
                ? 'नए हिंदी गाने लोड हो रहे हैं...'
                : 'नए भोजपुरी गाने लोड हो रहे हैं...'
              : pullDistance >= PULL_THRESHOLD
              ? 'छोड़ें — नए गाने लाने के लिए'
              : 'नए गाने लाने के लिए नीचे खींचें'}
          </span>
        </div>
      )}

      <div className="no-scrollbar sticky top-0 z-30 flex items-center gap-2 overflow-x-auto bg-[#080808] px-3 py-2.5">
        <button
          type="button"
          onClick={triggerFreshRefresh}
          disabled={refreshing || source === 'loading'}
          className="flex shrink-0 items-center gap-1 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-1.5 text-xs font-bold text-cyan-300 transition hover:bg-cyan-500/25 active:scale-95 disabled:opacity-50"
        >
          <RefreshCw className={`h-3 w-3 ${refreshing || source === 'loading' ? 'animate-spin' : ''}`} />
          <span>{isHindiQuery(query) ? 'नए हिंदी' : 'नए गाने'}</span>
        </button>

        {FEED_CATEGORIES.map((category) => {
          const isActive =
            category.label === 'सभी भोजपुरी'
              ? isBhojpuriMix
              : category.label === 'हिंदी हिट्स'
              ? isHindiMix && query !== 'Bollywood Romantic Songs 2026' && query !== 'Hindi DJ Remix Party Songs 2026'
              : category.query === query;
          return (
            <button
              key={category.label}
              type="button"
              onClick={() => {
                if (category.label === 'सभी भोजपुरी') {
                  onSelectQuery(pickNextFreshQuery(DEFAULT_FEED_QUERY));
                } else if (category.label === 'हिंदी हिट्स') {
                  onSelectQuery(pickNextFreshQuery('Bollywood New Songs 2026'));
                } else {
                  onSelectQuery(category.query);
                }
              }}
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
            <p>{isHindiQuery(query) ? 'ताज़ा हिंदी गाने लोड हो रहे हैं...' : 'ताज़ा भोजपुरी गाने लोड हो रहे हैं...'}</p>
          </div>
        )}

        {source === 'curated' && (
          <button
            type="button"
            onClick={triggerFreshRefresh}
            className="mx-auto flex items-center gap-1.5 rounded-full border border-[#2a2a2a] bg-[#141414] px-3.5 py-1.5 text-[11px] font-semibold text-cyan-300 transition hover:bg-[#1a1a1a] active:scale-95"
          >
            <RotateCw className="h-3.5 w-3.5" />
            लाइव नए गाने देखें
          </button>
        )}

        {source !== 'loading' &&
          items.map((item) => (
            <VideoCard key={item.id} item={item} onPlay={(picked) => player.play(picked, items)} />
          ))}

        {source !== 'loading' && hasMore && (
          <div ref={loadMoreRef} className="flex min-h-16 flex-col items-center justify-center gap-2 py-2 text-[11px] text-zinc-400">
            {loadingMore ? (
              <span className="flex items-center gap-1.5 text-cyan-300">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> और नए गाने लोड हो रहे हैं...
              </span>
            ) : (
              <button
                type="button"
                onClick={loadMore}
                className="rounded-full border border-[#2d2d2d] bg-[#161616] px-4 py-1.5 text-[11px] font-semibold text-zinc-200 transition hover:border-cyan-400/50 active:scale-95"
              >
                और नए गाने लोड करें
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
