import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, ChevronsDown, Heart, Loader2, RefreshCw, Share2, UserPlus, Volume2, VolumeX, Zap } from 'lucide-react';
import { fetchStreamLinks, searchVideos, searchVideosPaginated, type FeedItem } from '@/lib/youtube';
import { usePlayer } from '@/context/playerContext';

const SEEN_STORAGE_KEY = 'grb_seen_shorts_v2';
const FOLLOWED_CHANNELS_KEY = 'grb_followed_channels_v1';
const MAX_SEEN_HISTORY = 1500;
const KEEP_PREVIOUS_COUNT = 2;

type ShortsCategoryId = 'all' | 'bhojpuri' | 'hindi' | 'punjabi' | 'romantic' | 'dj' | 'sad';

const SHORTS_CATEGORIES: Array<{ id: ShortsCategoryId; label: string }> = [
  { id: 'all', label: 'सभी' },
  { id: 'bhojpuri', label: 'भोजपुरी' },
  { id: 'hindi', label: 'हिंदी' },
  { id: 'punjabi', label: 'पंजाबी' },
  { id: 'romantic', label: 'रोमांटिक' },
  { id: 'dj', label: 'DJ' },
  { id: 'sad', label: 'सैड' },
];

const SHORTS_POOLS: Record<Exclude<ShortsCategoryId, 'all'>, string[]> = {
  bhojpuri: [
    'Wave Music Bhojpuri official #shorts',
    'Worldwide Records Bhojpuri #shorts',
    'Saregama Hum Bhojpuri #shorts',
    'T-Series Hamaar Bhojpuri #shorts',
    'Pawan Singh official #shorts',
    'Khesari Lal Yadav official #shorts',
    'Shilpi Raj Bhojpuri #shorts',
    'Neelkamal Singh Bhojpuri #shorts',
    'Ritesh Pandey Bhojpuri #shorts',
    'Arvind Akela Kallu #shorts',
    'Bhojpuri new song 2026 #shorts',
    'Bhojpuri arkestra dance India #shorts',
    'Bhojpuri shayari status India #shorts',
  ],
  hindi: [
    'T-Series Hindi official #shorts',
    'Sony Music India #shorts',
    'Zee Music Company #shorts',
    'Arijit Singh Hindi song #shorts',
    'Jubin Nautiyal official #shorts',
    'Hindi Bollywood new song 2026 #shorts',
    'Desi Hindi comedy India #shorts',
  ],
  punjabi: [
    'Speed Records Punjabi #shorts',
    'White Hill Music Punjabi #shorts',
    'Diljit Dosanjh Karan Aujla #shorts',
    'Punjabi new song 2026 #shorts',
    'Haryanvi new song 2026 #shorts',
  ],
  romantic: [
    'Hindi romantic song status #shorts',
    'Bhojpuri romantic song #shorts',
    'Punjabi romantic status #shorts',
    'Arijit Singh love song #shorts',
    'Jubin Nautiyal romantic #shorts',
  ],
  dj: [
    'Bhojpuri DJ remix song #shorts',
    'Hindi DJ party song #shorts',
    'Punjabi DJ hits #shorts',
    'Desi dance DJ remix #shorts',
  ],
  sad: [
    'Hindi sad song status #shorts',
    'Bhojpuri sad song #shorts',
    'Pawan Singh sad song #shorts',
    'Khesari Lal sad status #shorts',
    'Punjabi sad song status #shorts',
  ],
};

function buildShortsPool(category: ShortsCategoryId): string[] {
  if (category === 'bhojpuri') {
    return [...SHORTS_POOLS.bhojpuri, ...SHORTS_POOLS.hindi, ...SHORTS_POOLS.punjabi, ...SHORTS_POOLS.dj];
  }
  if (category === 'hindi') {
    return [...SHORTS_POOLS.hindi, ...SHORTS_POOLS.romantic, ...SHORTS_POOLS.punjabi, ...SHORTS_POOLS.bhojpuri];
  }
  if (category === 'punjabi') {
    return [...SHORTS_POOLS.punjabi, ...SHORTS_POOLS.dj, ...SHORTS_POOLS.hindi, ...SHORTS_POOLS.bhojpuri];
  }
  if (category === 'romantic') {
    return [...SHORTS_POOLS.romantic, ...SHORTS_POOLS.hindi, ...SHORTS_POOLS.bhojpuri, ...SHORTS_POOLS.punjabi];
  }
  if (category === 'dj') {
    return [...SHORTS_POOLS.dj, ...SHORTS_POOLS.punjabi, ...SHORTS_POOLS.bhojpuri, ...SHORTS_POOLS.hindi];
  }
  if (category === 'sad') {
    return [...SHORTS_POOLS.sad, ...SHORTS_POOLS.hindi, ...SHORTS_POOLS.bhojpuri, ...SHORTS_POOLS.punjabi];
  }
  return [
    ...SHORTS_POOLS.bhojpuri,
    ...SHORTS_POOLS.hindi,
    ...SHORTS_POOLS.punjabi,
    ...SHORTS_POOLS.romantic,
    ...SHORTS_POOLS.dj,
    ...SHORTS_POOLS.sad,
  ];
}

const QUERY_MODIFIERS = ['', 'latest 2026', 'official', 'new song', 'trending India', 'superhit'];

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
    if (seen.has(id)) return;
    seen.add(id);
    const trimmed = Array.from(seen).slice(-MAX_SEEN_HISTORY);
    localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore storage errors
  }
}

function getFollowedChannels(): string[] {
  try {
    const raw = localStorage.getItem(FOLLOWED_CHANNELS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function saveFollowedChannels(channels: string[]) {
  try {
    localStorage.setItem(FOLLOWED_CHANNELS_KEY, JSON.stringify(channels));
  } catch {
    // ignore storage errors
  }
}

function filterGenuineShorts(items: FeedItem[]): FeedItem[] {
  const longOrFakePattern =
    /(full video|full song|mashup|jukebox|non[\s-]?stop|audio song|lyrical video|full movie|episode|reupload|compilation|reaction video|teaser reaction|part\s*\d+\s*of\s*\d+)/i;

  const foreignScriptPattern = /[\u0400-\u04FF\u0600-\u06FF\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF\u0E00-\u0E7F]/;

  const indianContextPattern =
    /([\u0900-\u097F\u0A00-\u0A7F]|bhojpuri|hindi|punjabi|haryanvi|desi|india|indian|bollywood|pawan|khesari|shilpi|neelkamal|ritesh|kallu|amrapali|akanksha|kajal|nirahua|manoj|arijit|jubin|neha|badshah|diljit|karan|sidhu|wave music|worldwide|saregama|t-series|zee music|sony music|speed records|tips|yrf|grb|bihar|up|punjab|patna|dj|geet|gana|pyar|dil|jaan|saajan|piya|holi|chaita|vivah|shaadi|shayari)/i;

  return items.filter((item) => {
    const dur = typeof item.duration === 'number' ? item.duration : 0;
    if (dur < 4 || dur > 65) return false;

    const title = (item.title || '').trim();
    const channel = (item.channel || '').trim();
    if (!title || !channel || channel.toLowerCase() === 'unknown') return false;

    if (longOrFakePattern.test(title) || longOrFakePattern.test(channel)) return false;
    if (foreignScriptPattern.test(title) || foreignScriptPattern.test(channel)) return false;
    if (!indianContextPattern.test(`${title} ${channel}`)) return false;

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
  const [activeCategory, setActiveCategory] = useState<ShortsCategoryId>('all');
  const [shorts, setShorts] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(false);
  const [autoNext, setAutoNext] = useState(true);
  const [isAppVisible, setIsAppVisible] = useState(true);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [followedChannels, setFollowedChannels] = useState<string[]>(() => getFollowedChannels());
  const [streamMap, setStreamMap] = useState<Record<string, string | 'embed'>>({});

  const feedRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const advancingRef = useRef(false);
  const fetchingRef = useRef(false);
  const fetchTimerRef = useRef<number | null>(null);
  const activeIndexRef = useRef(0);
  const shortsRef = useRef<FeedItem[]>([]);
  const poolRef = useRef<string[]>(buildShortsPool('all'));
  const topicCursorRef = useRef(0);
  const pageTokensRef = useRef<Record<string, string | null>>({});

  activeIndexRef.current = activeIndex;
  shortsRef.current = shorts;

  useEffect(() => {
    window.__GRB_VIDEO_MODE__ = true;
    if (player.isPlaying) {
      player.togglePlayPause();
    }
  }, []);

  useEffect(() => {
    const pauseShorts = () => {
      setIsAppVisible(false);
      if (videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
      }
    };

    const resumeShorts = () => {
      if (!document.hidden) {
        setIsAppVisible(true);
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        pauseShorts();
      } else {
        resumeShorts();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', pauseShorts);
    window.addEventListener('pagehide', pauseShorts);
    window.addEventListener('focus', resumeShorts);
    window.addEventListener('pageshow', resumeShorts);
    window.addEventListener('grb-app-bg', pauseShorts);
    window.addEventListener('grb-app-fg', resumeShorts);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', pauseShorts);
      window.removeEventListener('pagehide', pauseShorts);
      window.removeEventListener('focus', resumeShorts);
      window.removeEventListener('pageshow', resumeShorts);
      window.removeEventListener('grb-app-bg', pauseShorts);
      window.removeEventListener('grb-app-fg', resumeShorts);
    };
  }, []);

  const fetchFreshBatch = useCallback(async (attempt = 0): Promise<FeedItem[]> => {
    const seenHistory = getSeenIds();
    const currentQueueIds = new Set(shortsRef.current.map((s) => s.id));
    const orders: Array<'relevance' | 'date' | 'viewCount'> = ['relevance', 'date', 'viewCount'];

    const followed = getFollowedChannels();
    const dynamicTopics = [...poolRef.current];
    if (followed.length > 0 && activeCategory === 'all') {
      const randomFollowed = followed[Math.floor(Math.random() * followed.length)];
      dynamicTopics.unshift(`${randomFollowed} #shorts`);
    }

    const batch: Array<{ query: string; order: 'relevance' | 'date' | 'viewCount'; token: string | null }> = [];
    for (let i = 0; i < 4; i += 1) {
      const idx = topicCursorRef.current;
      topicCursorRef.current += 1;
      const base = dynamicTopics[idx % dynamicTopics.length];
      const modIdx = Math.floor(idx / dynamicTopics.length) % QUERY_MODIFIERS.length;
      const mod = QUERY_MODIFIERS[modIdx];
      const query = mod ? `${base} ${mod}` : base;
      const order = orders[(idx + attempt) % orders.length];
      const key = `${query}::${order}`;
      const token = pageTokensRef.current[key] ?? null;
      batch.push({ query, order, token });
    }

    const results = await Promise.allSettled(
      batch.map(async ({ query, order, token }) => {
        try {
          const page = await searchVideosPaginated(query, order, token);
          const key = `${query}::${order}`;
          pageTokensRef.current[key] = page.nextPageToken;
          if (page.videos.length > 0) return page.videos;
        } catch {}
        return await searchVideos(query, order);
      })
    );

    const unseen: FeedItem[] = [];
    const seenFallback: FeedItem[] = [];
    const localIds = new Set<string>();

    for (const res of results) {
      if (res.status !== 'fulfilled') continue;
      const genuine = filterGenuineShorts(res.value);
      for (const item of genuine) {
        if (localIds.has(item.id) || currentQueueIds.has(item.id)) continue;
        localIds.add(item.id);
        if (seenHistory.has(item.id)) {
          seenFallback.push(item);
        } else {
          unseen.push(item);
        }
      }
    }

    if (unseen.length < 4 && attempt < 2) {
      const extra = await fetchFreshBatch(attempt + 1);
      for (const item of extra) {
        if (!localIds.has(item.id)) {
          localIds.add(item.id);
          unseen.push(item);
        }
      }
    }

    const finalItems = unseen.length > 0 ? unseen : seenFallback;
    return shuffleItems(finalItems);
  }, [activeCategory]);

  const loadShorts = useCallback(
    async (append = false) => {
      if (fetchingRef.current) return;
      fetchingRef.current = true;

      if (fetchTimerRef.current) window.clearTimeout(fetchTimerRef.current);
      fetchTimerRef.current = window.setTimeout(() => {
        fetchingRef.current = false;
        setLoading(false);
        setLoadingMore(false);
      }, 10_000);

      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }

      try {
        const freshItems = await fetchFreshBatch(0);
        if (freshItems.length > 0) {
          setShorts((prev) => {
            if (!append) return freshItems;
            const existing = new Set(prev.map((i) => i.id));
            return [...prev, ...freshItems.filter((i) => !existing.has(i.id))];
          });

          if (!append) {
            setActiveIndex(0);
            if (feedRef.current) feedRef.current.scrollTop = 0;
          }
        }
      } catch {
        // keep current queue
      } finally {
        if (fetchTimerRef.current) {
          window.clearTimeout(fetchTimerRef.current);
          fetchTimerRef.current = null;
        }
        fetchingRef.current = false;
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [fetchFreshBatch]
  );

  const handleSelectCategory = (catId: ShortsCategoryId) => {
    if (catId === activeCategory && shorts.length > 0) return;
    setActiveCategory(catId);
    poolRef.current = buildShortsPool(catId);
    topicCursorRef.current = 0;
    pageTokensRef.current = {};
    fetchingRef.current = false;
    setShorts([]);
    void loadShorts(false);
  };

  useEffect(() => {
    poolRef.current = buildShortsPool(activeCategory);
    topicCursorRef.current = 0;
    void loadShorts(false);
    return () => {
      if (fetchTimerRef.current) {
        window.clearTimeout(fetchTimerRef.current);
        fetchTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const current = shorts[activeIndex];
    if (current?.id && isAppVisible) {
      markIdSeen(current.id);
    }

    if (activeIndex > KEEP_PREVIOUS_COUNT + 1 && !advancingRef.current) {
      const dropCount = activeIndex - KEEP_PREVIOUS_COUNT;
      const el = feedRef.current;
      const itemHeight = el?.clientHeight || 0;

      setShorts((prev) => prev.slice(dropCount));
      setActiveIndex((prevIdx) => Math.max(0, prevIdx - dropCount));

      if (el && itemHeight > 0) {
        requestAnimationFrame(() => {
          el.scrollTop = Math.max(0, el.scrollTop - dropCount * itemHeight);
        });
      }
    }
  }, [activeIndex, shorts, isAppVisible]);

  useEffect(() => {
    const remainingAhead = shorts.length - 1 - activeIndex;
    if (shorts.length > 0 && remainingAhead <= 8) {
      void loadShorts(true);
    }
  }, [activeIndex, shorts.length, loadShorts]);

  useEffect(() => {
    const targets = [shorts[activeIndex], shorts[activeIndex + 1], shorts[activeIndex + 2]].filter(Boolean);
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

    const currentIdx = activeIndexRef.current;
    const nextIdx = currentIdx + 1;
    if (nextIdx >= shortsRef.current.length) {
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
    }, 750);
  }, [loadShorts, isAppVisible]);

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

  const toggleFollow = (channelName: string) => {
    const clean = channelName.trim();
    if (!clean) return;
    setFollowedChannels((prev) => {
      const exists = prev.includes(clean);
      const updated = exists ? prev.filter((c) => c !== clean) : [clean, ...prev];
      saveFollowedChannels(updated);
      return updated;
    });
  };

  const shareShort = (item: FeedItem) => {
    const url = `https://youtube.com/shorts/${item.id}`;
    if (navigator.share) {
      navigator.share({ title: item.title, url }).catch(() => {});
    }
  };

  return (
    <div className="relative flex h-full w-full flex-col bg-black">
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex flex-col gap-2 bg-gradient-to-b from-black/85 via-black/45 to-transparent px-3.5 py-2.5">
        <div className="flex items-center justify-between">
          <div className="pointer-events-auto flex items-center gap-2">
            <span className="flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-1 text-[10px] font-black tracking-wide text-white shadow">
              <Zap className="h-3 w-3 fill-white" /> SHORTS
            </span>
            {followedChannels.length > 0 && (
              <span className="rounded-full bg-black/60 px-2.5 py-1 text-[10px] font-bold text-cyan-300 backdrop-blur-sm">
                Following: {followedChannels.length}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => void loadShorts(false)}
            aria-label="Refresh Shorts"
            className="pointer-events-auto rounded-full bg-black/55 p-2 text-cyan-300 backdrop-blur-sm active:scale-95"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading || loadingMore ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="no-scrollbar pointer-events-auto flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {SHORTS_CATEGORIES.map((cat) => {
            const isActive = cat.id === activeCategory;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleSelectCategory(cat.id)}
                className={`whitespace-nowrap rounded-full px-3 py-1 text-[10px] font-bold backdrop-blur-sm transition active:scale-95 ${
                  isActive
                    ? 'bg-white text-black shadow'
                    : 'bg-black/55 text-zinc-200 hover:bg-black/75'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {loading && shorts.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 text-xs text-zinc-300">
          <Loader2 className="h-7 w-7 animate-spin text-red-500" />
          <p>ओरिजिनल Shorts लोड हो रहे हैं...</p>
        </div>
      ) : shorts.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center text-xs text-zinc-300">
          <p>अभी कोई नया ओरिजिनल Short वीडियो नहीं मिला।</p>
          <button
            type="button"
            onClick={() => void loadShorts(false)}
            className="rounded-full bg-red-600 px-4 py-1.5 text-xs font-bold text-white active:scale-95"
          >
            ओरिजिनल Shorts खोजें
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
            const isFollowed = followedChannels.includes(item.channel.trim());
            const source = streamMap[item.id];
            const isDirectMp4 = Boolean(source && source !== 'embed');

            return (
              <div
                key={item.id}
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
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-extrabold text-cyan-300">@{item.channel}</p>
                    <button
                      type="button"
                      onClick={() => toggleFollow(item.channel)}
                      className={`pointer-events-auto flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold transition active:scale-95 ${
                        isFollowed
                          ? 'border border-cyan-400/60 bg-cyan-400/20 text-cyan-200'
                          : 'bg-white text-black'
                      }`}
                    >
                      {isFollowed ? (
                        <>
                          <Check className="h-3 w-3" /> Following
                        </>
                      ) : (
                        <>
                          <UserPlus className="h-3 w-3" /> फॉलो
                        </>
                      )}
                    </button>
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
