import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronsDown, Heart, Loader2, RefreshCw, Share2, Volume2, VolumeX, Zap } from 'lucide-react';
import { fetchStreamLinks, searchVideos, type FeedItem } from '@/lib/youtube';
import { usePlayer } from '@/context/playerContext';

const SEEN_STORAGE_KEY = 'grb_seen_shorts_v1';

const SHORTS_QUERIES = [
  'Bhojpuri shorts video 2026 #shorts',
  'Hindi Bollywood shorts 2026 #shorts',
  'Bhojpuri Hindi dance reel #shorts',
  'Trending viral shorts 2026 #shorts',
  'Bhojpuri status 30 second #shorts',
  'Hindi comedy shayari reel #shorts',
  'Pawan Singh Khesari Lal shorts #shorts',
  'New Bhojpuri reel song 2026 #shorts',
  'Bollywood romantic short video #shorts',
  'Desi dance viral short #shorts',
  'Bhojpuri sad status #shorts',
  'Hindi attitude shayari short #shorts',
];

const EXTRA_VARIATIONS = [
  'new today',
  'trending now',
  'viral 2026',
  'latest reel',
  'superhit',
  'best status',
];

function getSeenIds(): Set<string> {
  try {
    const raw = localStorage.getItem(SEEN_STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr) : new Set();
  } catch {
    return new Set();
  }
}

function markIdSeen(id: string) {
  try {
    const seen = getSeenIds();
    seen.add(id);
    const trimmed = Array.from(seen).slice(-400);
    localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore storage errors
  }
}

function filterGenuineShorts(items: FeedItem[]): FeedItem[] {
  const longTitlePattern =
    /(full video|full song|mashup|jukebox|non[\s-]?stop|audio song|lyrical video|full movie|episode)/i;

  return items.filter((item) => {
    const dur = typeof item.duration === 'number' ? item.duration : 0;
    if (dur < 4 || dur > 65) return false;
    if (longTitlePattern.test(item.title)) return false;
    return true;
  });
}

function shuffleItems<T>(list: T[]): T[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function formatSeconds(sec?: number): string {
  if (!sec || sec <= 0) return '';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export default function ShortsSection() {
  const player = usePlayer();
  const [shorts, setShorts] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(false);
  const [autoNext, setAutoNext] = useState(true);
  const [isAppVisible, setIsAppVisible] = useState(true);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [streamMap, setStreamMap] = useState<Record<string, string | 'embed'>>({});

  const feedRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const advancingRef = useRef(false);
  const queryIdxRef = useRef(Math.floor(Math.random() * SHORTS_QUERIES.length));
  const fetchingRef = useRef(false);

  useEffect(() => {
    window.__GRB_VIDEO_MODE__ = true;
    if (player.isPlaying) {
      player.togglePlayPause();
    }
  }, []);

  // Pause Shorts immediately when user switches to another app (e.g. Gemini)
  useEffect(() => {
    const handleVisibility = () => {
      const visible = !document.hidden;
      setIsAppVisible(visible);
      if (!visible && videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  // Always fetch fresh unseen shorts for infinite feed and refresh
  const loadShorts = useCallback(async (append = false) => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    if (append) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }

    try {
      const seenHistory = getSeenIds();
      const batchQueries: string[] = [];
      for (let i = 0; i < 3; i += 1) {
        const base = SHORTS_QUERIES[queryIdxRef.current % SHORTS_QUERIES.length];
        const variant = EXTRA_VARIATIONS[(queryIdxRef.current + i) % EXTRA_VARIATIONS.length];
        queryIdxRef.current += 1;
        batchQueries.push(`${base} ${variant}`);
      }

      const orders: Array<'relevance' | 'date' | 'viewCount'> = ['relevance', 'date', 'viewCount'];
      const results = await Promise.allSettled(
        batchQueries.map((q, idx) => searchVideos(q, orders[idx % orders.length]))
      );

      const freshUnseen: FeedItem[] = [];
      const fallbackPool: FeedItem[] = [];
      const localSeen = new Set<string>();

      for (const res of results) {
        if (res.status !== 'fulfilled') continue;
        const genuine = filterGenuineShorts(res.value);
        for (const item of genuine) {
          if (localSeen.has(item.id)) continue;
          localSeen.add(item.id);
          if (!seenHistory.has(item.id)) {
            freshUnseen.push(item);
          } else {
            fallbackPool.push(item);
          }
        }
      }

      const picked = shuffleItems(
        freshUnseen.length >= 6 ? freshUnseen : [...freshUnseen, ...fallbackPool]
      );

      setShorts((prev) => {
        if (!append) return picked;
        const existing = new Set(prev.map((i) => i.id));
        const nextItems = picked.filter((i) => !existing.has(i.id));
        return [...prev, ...nextItems];
      });

      if (!append) {
        setActiveIndex(0);
        if (feedRef.current) feedRef.current.scrollTop = 0;
      }
    } catch {
      // keep existing list
    } finally {
      fetchingRef.current = false;
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    void loadShorts(false);
  }, [loadShorts]);

  useEffect(() => {
    const current = shorts[activeIndex];
    if (current?.id && isAppVisible) {
      markIdSeen(current.id);
    }
  }, [activeIndex, shorts, isAppVisible]);

  useEffect(() => {
    if (shorts.length > 0 && activeIndex >= shorts.length - 6) {
      void loadShorts(true);
    }
  }, [activeIndex, shorts.length, loadShorts]);

  useEffect(() => {
    const targets = [shorts[activeIndex], shorts[activeIndex + 1]].filter(Boolean);
    for (const item of targets) {
      if (!item || streamMap[item.id]) continue;
      void fetchStreamLinks(item.id).then((links) => {
        setStreamMap((prev) => ({
          ...prev,
          [item.id]: links.videoUrl ? links.videoUrl : 'embed',
        }));
      });
    }
  }, [activeIndex, shorts, streamMap]);

  const scrollToNextShort = useCallback(() => {
    if (!isAppVisible) return;
    const el = feedRef.current;
    if (!el || el.clientHeight === 0 || advancingRef.current) return;
    const nextIdx = activeIndex + 1;
    if (nextIdx >= shorts.length) {
      void loadShorts(true);
      return;
    }

    advancingRef.current = true;
    el.scrollTo({
      top: nextIdx * el.clientHeight,
      behavior: 'smooth',
    });
    setActiveIndex(nextIdx);
    setTimeout(() => {
      advancingRef.current = false;
    }, 800);
  }, [activeIndex, shorts.length, loadShorts, isAppVisible]);

  // Auto-advance timer runs ONLY while the app is open on screen
  useEffect(() => {
    if (!autoNext || !isAppVisible || shorts.length === 0) return;
    const currentItem = shorts[activeIndex];
    if (!currentItem) return;

    const resolved = streamMap[currentItem.id];
    if (resolved && resolved !== 'embed') return;

    const durSec = currentItem.duration && currentItem.duration > 3 ? currentItem.duration : 30;
    const timer = setTimeout(() => {
      scrollToNextShort();
    }, (durSec + 1.5) * 1000);

    return () => clearTimeout(timer);
  }, [activeIndex, autoNext, isAppVisible, shorts, streamMap, scrollToNextShort]);

  const handleScroll = () => {
    const el = feedRef.current;
    if (!el || el.clientHeight === 0) return;
    const nextIndex = Math.round(el.scrollTop / el.clientHeight);
    if (nextIndex !== activeIndex && nextIndex >= 0 && nextIndex < shorts.length) {
      setActiveIndex(nextIndex);
    }
  };

  const togglePlayPauseVideo = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      void vid.play();
    } else {
      vid.pause();
    }
  };

  const toggleLike = (id: string) => {
    setLikedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const shareShort = (item: FeedItem) => {
    const url = `https://youtube.com/shorts/${item.id}`;
    if (navigator.share) {
      navigator.share({ title: item.title, url }).catch(() => {});
    }
  };

  return (
    <div className="relative flex h-full w-full flex-col bg-black">
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between bg-gradient-to-b from-black/80 via-black/35 to-transparent px-3.5 py-3">
        <span className="pointer-events-auto flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-1 text-[10px] font-black tracking-wide text-white shadow">
          <Zap className="h-3 w-3 fill-white" /> SHORTS
        </span>
        <button
          type="button"
          onClick={() => void loadShorts(false)}
          aria-label="Refresh Shorts"
          className="pointer-events-auto rounded-full bg-black/55 p-2 text-cyan-300 backdrop-blur-sm active:scale-95"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading || loadingMore ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {loading && shorts.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 text-xs text-zinc-300">
          <Loader2 className="h-7 w-7 animate-spin text-red-500" />
          <p>Shorts लोड हो रहे हैं...</p>
        </div>
      ) : shorts.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center text-xs text-zinc-300">
          <p>अभी कोई Short वीडियो नहीं मिला।</p>
          <button
            type="button"
            onClick={() => void loadShorts(false)}
            className="rounded-full bg-red-600 px-4 py-1.5 text-xs font-bold text-white active:scale-95"
          >
            Shorts लोड करें
          </button>
        </div>
      ) : (
        <div
          ref={feedRef}
          onScroll={handleScroll}
          className="no-scrollbar h-full w-full snap-y snap-mandatory overflow-y-scroll"
        >
          {shorts.map((item, idx) => {
            const isCurrent = idx === activeIndex;
            const liked = Boolean(likedIds[item.id]);
            const source = streamMap[item.id];
            const isDirectMp4 = Boolean(source && source !== 'embed');

            return (
              <div
                key={`${item.id}-${idx}`}
                className="relative flex h-full w-full shrink-0 snap-start items-center justify-center overflow-hidden bg-black"
              >
                {isCurrent && isAppVisible && isDirectMp4 ? (
                  <video
                    ref={videoRef}
                    key={`${item.id}-mp4`}
                    src={source}
                    poster={item.thumbnail}
                    autoPlay
                    playsInline
                    muted={muted}
                    loop={!autoNext}
                    onClick={togglePlayPauseVideo}
                    onEnded={() => {
                      if (autoNext) scrollToNextShort();
                    }}
                    onError={() => {
                      setStreamMap((prev) => ({ ...prev, [item.id]: 'embed' }));
                    }}
                    className="h-full w-full bg-black object-cover"
                  />
                ) : isCurrent && isAppVisible && source === 'embed' ? (
                  <iframe
                    key={`${item.id}-embed-${muted ? 'm' : 'u'}`}
                    src={`https://www.youtube.com/embed/${encodeURIComponent(
                      item.id
                    )}?autoplay=1&playsinline=1&rel=0&modestbranding=1&controls=1${
                      autoNext ? '' : `&loop=1&playlist=${encodeURIComponent(item.id)}`
                    }${muted ? '&mute=1' : ''}`}
                    title={item.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                    allowFullScreen
                    className="h-full w-full border-0 bg-black"
                  />
                ) : (
                  <div className="relative h-full w-full">
                    <img
                      src={item.thumbnail}
                      alt={item.title}
                      className="h-full w-full object-cover opacity-85"
                    />
                    {isCurrent && isAppVisible && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/35">
                        <Loader2 className="h-8 w-8 animate-spin text-cyan-300" />
                      </div>
                    )}
                  </div>
                )}

                <div className="absolute bottom-24 right-3 z-20 flex flex-col items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => toggleLike(item.id)}
                    className="flex flex-col items-center gap-1 text-white active:scale-90"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-black/55 backdrop-blur-sm">
                      <Heart className={`h-5 w-5 ${liked ? 'fill-red-500 text-red-500' : 'text-white'}`} />
                    </span>
                    <span className="text-[10px] font-bold">{liked ? 'Liked' : 'पसंद'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAutoNext((a) => !a)}
                    className="flex flex-col items-center gap-1 text-white active:scale-90"
                  >
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-full backdrop-blur-sm ${
                        autoNext ? 'bg-cyan-400 text-black' : 'bg-black/55 text-zinc-300'
                      }`}
                    >
                      <ChevronsDown className="h-5 w-5" />
                    </span>
                    <span className="text-[10px] font-bold">{autoNext ? 'Auto ON' : 'Auto OFF'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMuted((m) => !m)}
                    className="flex flex-col items-center gap-1 text-white active:scale-90"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-black/55 backdrop-blur-sm">
                      {muted ? <VolumeX className="h-5 w-5 text-red-400" /> : <Volume2 className="h-5 w-5 text-cyan-300" />}
                    </span>
                    <span className="text-[10px] font-bold">{muted ? 'म्यूट' : 'आवाज़'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => shareShort(item)}
                    className="flex flex-col items-center gap-1 text-white active:scale-90"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-black/55 backdrop-blur-sm">
                      <Share2 className="h-5 w-5 text-white" />
                    </span>
                    <span className="text-[10px] font-bold">शेयर</span>
                  </button>
                </div>

                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-3 pb-20 pt-10 pr-16">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-extrabold text-cyan-300">@{item.channel}</p>
                    {item.duration ? (
                      <span className="rounded bg-white/15 px-1.5 py-0.5 text-[9px] font-bold text-zinc-200">
                        {formatSeconds(item.duration)}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs font-semibold leading-snug text-white">{item.title}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
