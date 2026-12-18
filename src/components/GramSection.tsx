import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Play, Plus, RefreshCw } from 'lucide-react';
import PostCard from '@/components/gram/PostCard';
import NewPostSheet from '@/components/gram/NewPostSheet';
import StoryBar from '@/components/gram/StoryBar';
import { useGramFeed } from '@/hooks/useGramFeed';
import { searchVideos, searchVideosPaginated, type FeedItem } from '@/lib/youtube';

type GramCategoryId = 'all' | 'bhojpuri' | 'hindi' | 'punjabi' | 'romantic' | 'dj' | 'sad';

const GRAM_CATEGORIES: Array<{ id: GramCategoryId; label: string }> = [
  { id: 'all', label: 'सभी' },
  { id: 'bhojpuri', label: 'भोजपुरी' },
  { id: 'hindi', label: 'हिंदी' },
  { id: 'punjabi', label: 'पंजाबी' },
  { id: 'romantic', label: 'रोमांटिक' },
  { id: 'dj', label: 'DJ' },
  { id: 'sad', label: 'सैड' },
];

const GRAM_QUERY_POOLS: Record<Exclude<GramCategoryId, 'all'>, string[]> = {
  bhojpuri: [
    'Bhojpuri new song 2026 #shorts',
    'Pawan Singh trending #shorts',
    'Khesari Lal Yadav #shorts',
    'Shilpi Raj Bhojpuri #shorts',
    'Bhojpuri dance reel India #shorts',
  ],
  hindi: [
    'Hindi trending song 2026 #shorts',
    'Bollywood dance reel #shorts',
    'Arijit Singh status #shorts',
    'T-Series Hindi #shorts',
  ],
  punjabi: [
    'Punjabi new song 2026 #shorts',
    'Diljit Dosanjh reel #shorts',
    'Karan Aujla status #shorts',
    'Haryanvi dance reel #shorts',
  ],
  romantic: [
    'Hindi romantic status #shorts',
    'Bhojpuri romantic song #shorts',
    'Punjabi love status #shorts',
  ],
  dj: [
    'Bhojpuri DJ remix #shorts',
    'Hindi DJ party song #shorts',
    'Punjabi DJ hits #shorts',
  ],
  sad: [
    'Hindi sad status #shorts',
    'Bhojpuri sad song #shorts',
    'Punjabi sad status #shorts',
  ],
};

function buildGramPool(category: GramCategoryId): string[] {
  if (category === 'all') {
    return [
      ...GRAM_QUERY_POOLS.bhojpuri,
      ...GRAM_QUERY_POOLS.hindi,
      ...GRAM_QUERY_POOLS.punjabi,
      ...GRAM_QUERY_POOLS.romantic,
      ...GRAM_QUERY_POOLS.dj,
      ...GRAM_QUERY_POOLS.sad,
    ];
  }
  return [
    ...GRAM_QUERY_POOLS[category],
    ...GRAM_QUERY_POOLS.bhojpuri,
    ...GRAM_QUERY_POOLS.hindi,
    ...GRAM_QUERY_POOLS.punjabi,
  ];
}

function shuffleItems<T>(list: T[]): T[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export default function GramSection() {
  const feed = useGramFeed();
  const [composerOpen, setComposerOpen] = useState(false);
  const closeComposer = useCallback(() => setComposerOpen(false), []);

  const [activeCategory, setActiveCategory] = useState<GramCategoryId>('all');
  const [discoverReels, setDiscoverReels] = useState<FeedItem[]>([]);
  const [loadingReels, setLoadingReels] = useState(false);
  const [activeReelId, setActiveReelId] = useState<string | null>(null);

  const fetchingRef = useRef(false);
  const fetchTimerRef = useRef<number | null>(null);
  const poolRef = useRef<string[]>(buildGramPool('all'));
  const cursorRef = useRef(0);
  const pageTokensRef = useRef<Record<string, string | null>>({});
  const reelRefs = useRef<Record<string, HTMLElement | null>>({});

  const loadDiscoverReels = useCallback(async (append = false) => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    setLoadingReels(true);

    if (fetchTimerRef.current) window.clearTimeout(fetchTimerRef.current);
    fetchTimerRef.current = window.setTimeout(() => {
      fetchingRef.current = false;
      setLoadingReels(false);
    }, 10_000);

    try {
      const orders: Array<'relevance' | 'date' | 'viewCount'> = ['relevance', 'date', 'viewCount'];
      const batch: Array<{ query: string; order: 'relevance' | 'date' | 'viewCount'; token: string | null }> = [];

      for (let i = 0; i < 3; i += 1) {
        const idx = cursorRef.current;
        cursorRef.current += 1;
        const base = poolRef.current[idx % poolRef.current.length];
        const order = orders[idx % orders.length];
        const key = `${base}::${order}`;
        batch.push({ query: base, order, token: pageTokensRef.current[key] ?? null });
      }

      const results = await Promise.allSettled(
        batch.map(async ({ query, order, token }) => {
          try {
            const page = await searchVideosPaginated(query, order, token);
            pageTokensRef.current[`${query}::${order}`] = page.nextPageToken;
            if (page.videos.length > 0) return page.videos;
          } catch {
            return await searchVideos(query, order);
          }
          return await searchVideos(query, order);
        })
      );

      const collected: FeedItem[] = [];
      const seen = new Set<string>();
      for (const res of results) {
        if (res.status !== 'fulfilled') continue;
        for (const item of res.value) {
          if (!item?.id || seen.has(item.id)) continue;
          seen.add(item.id);
          collected.push(item);
        }
      }

      const shuffled = shuffleItems(collected);
      if (shuffled.length > 0) {
        setDiscoverReels((prev) => {
          if (!append) return shuffled;
          const existing = new Set(prev.map((i) => i.id));
          return [...prev, ...shuffled.filter((i) => !existing.has(i.id))];
        });
      }
    } catch {
      return;
    } finally {
      if (fetchTimerRef.current) {
        window.clearTimeout(fetchTimerRef.current);
        fetchTimerRef.current = null;
      }
      fetchingRef.current = false;
      setLoadingReels(false);
    }
  }, []);

  useEffect(() => {
    poolRef.current = buildGramPool(activeCategory);
    cursorRef.current = 0;
    void loadDiscoverReels(false);
    return () => {
      if (fetchTimerRef.current) {
        window.clearTimeout(fetchTimerRef.current);
        fetchTimerRef.current = null;
      }
    };
  }, [loadDiscoverReels]);

  useEffect(() => {
    if (discoverReels.length === 0 || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        let bestId: string | null = null;
        let bestRatio = 0;

        for (const entry of entries) {
          const id = entry.target.getAttribute('data-reel-id');
          if (entry.isIntersecting && entry.intersectionRatio > bestRatio && id) {
            bestRatio = entry.intersectionRatio;
            bestId = id;
          }
        }

        if (bestId && bestRatio >= 0.6) {
          setActiveReelId(bestId);
        }
      },
      { threshold: [0.4, 0.6, 0.8] }
    );

    for (const reel of discoverReels) {
      const el = reelRefs.current[reel.id];
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [discoverReels]);

  const handleCategoryChange = (catId: GramCategoryId) => {
    if (catId === activeCategory && discoverReels.length > 0) return;
    setActiveCategory(catId);
    poolRef.current = buildGramPool(catId);
    cursorRef.current = 0;
    pageTokensRef.current = {};
    fetchingRef.current = false;
    setDiscoverReels([]);
    setActiveReelId(null);
    void loadDiscoverReels(false);
  };

  return (
    <div className="pb-6">
      <StoryBar onAddStory={() => setComposerOpen(true)} />

      <div className="flex items-center justify-between px-3 py-3">
        <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">आपकी क्लिप्स</p>
        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-400 to-cyan-400 px-3.5 py-1.5 text-xs font-bold text-black shadow-md shadow-cyan-500/20 transition hover:brightness-110 active:scale-95"
        >
          <Plus className="h-3.5 w-3.5" /> नई पोस्ट
        </button>
      </div>

      <div className="divide-y divide-[#1f1f1f]">
        {feed.posts.map((post) => (
          <PostCard key={post.id} post={post} feed={feed} />
        ))}
        {feed.posts.length === 0 && (
          <p className="px-3 py-5 text-center text-xs text-zinc-500">
            अभी कोई निजी पोस्ट नहीं। "+ नई पोस्ट" बनाकर शुरुआत करें।
          </p>
        )}
      </div>

      <section className="mt-4 border-t border-[#1f1f1f] px-3 pt-4">
        <div className="mb-2.5 flex items-center justify-between">
          <p className="text-xs font-bold uppercase tracking-wider text-cyan-300">एक्सप्लोर रील्स</p>
          <button
            type="button"
            onClick={() => void loadDiscoverReels(false)}
            aria-label="Refresh Reels"
            className="rounded-full bg-[#181818] p-1.5 text-cyan-300 active:scale-95"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingReels ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="no-scrollbar mb-3 flex items-center gap-1.5 overflow-x-auto pb-1">
          {GRAM_CATEGORIES.map((cat) => {
            const isActive = cat.id === activeCategory;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategoryChange(cat.id)}
                className={`whitespace-nowrap rounded-full px-3 py-1 text-[10px] font-bold transition active:scale-95 ${
                  isActive
                    ? 'bg-gradient-to-r from-amber-400 to-cyan-400 text-black'
                    : 'bg-[#181818] text-zinc-300 hover:bg-[#242424]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {loadingReels && discoverReels.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-10 text-xs text-zinc-400">
            <Loader2 className="h-6 w-6 animate-spin text-cyan-400" />
            <p>नए रील्स लोड हो रहे हैं...</p>
          </div>
        ) : (
          <div className="space-y-4">
            {discoverReels.map((reel) => {
              const isPlaying = activeReelId === reel.id;
              return (
                <article
                  key={reel.id}
                  data-reel-id={reel.id}
                  ref={(el) => {
                    reelRefs.current[reel.id] = el;
                  }}
                  className="overflow-hidden rounded-2xl border border-[#222222] bg-[#101010]"
                >
                  <div className="flex items-center justify-between px-3 py-2">
                    <p className="truncate text-xs font-bold text-cyan-300">@{reel.channel}</p>
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-bold text-zinc-300">
                      Reel
                    </span>
                  </div>

                  <div className="relative aspect-[9/14] w-full bg-black">
                    {isPlaying ? (
                      <iframe
                        src={`https://www.youtube.com/embed/${encodeURIComponent(
                          reel.id
                        )}?autoplay=1&playsinline=1&rel=0&modestbranding=1&controls=1`}
                        title={reel.title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                        allowFullScreen
                        className="h-full w-full border-0"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActiveReelId(reel.id)}
                        className="group relative h-full w-full"
                      >
                        <img
                          src={reel.thumbnail}
                          alt={reel.title}
                          className="h-full w-full object-cover opacity-90 transition group-hover:scale-105"
                        />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur-sm">
                            <Play className="ml-0.5 h-6 w-6 fill-white" />
                          </span>
                        </span>
                      </button>
                    )}
                  </div>

                  <p className="line-clamp-2 px-3 py-2.5 text-xs font-medium text-zinc-200">{reel.title}</p>
                </article>
              );
            })}

            {discoverReels.length > 0 && (
              <button
                type="button"
                onClick={() => void loadDiscoverReels(true)}
                disabled={loadingReels}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#2a2a2a] bg-[#141414] py-2.5 text-xs font-bold text-cyan-300 transition hover:bg-[#1b1b1b] active:scale-95 disabled:opacity-60"
              >
                {loadingReels ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> और लोड हो रहा है...
                  </>
                ) : (
                  'और रील्स देखें'
                )}
              </button>
            )}
          </div>
        )}
      </section>

      <NewPostSheet open={composerOpen} onClose={closeComposer} onCreated={feed.addPost} />
    </div>
  );
}
