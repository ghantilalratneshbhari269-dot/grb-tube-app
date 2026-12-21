import { useCallback, useEffect, useRef, useState } from 'react';
import { CURATED_SONGS } from '@/data/curated';
import { loadFeed } from '@/lib/homeFeed';
import { searchVideos, type FeedItem, type SearchSort } from '@/lib/youtube';

export type FeedSource = 'loading' | 'live' | 'curated';

interface FeedState {
  items: FeedItem[];
  source: FeedSource;
}

const SEEN_HISTORY_KEY = 'grb_seen_feed_history_v2';
const MAX_SEEN_IDS = 600;
const INSTANT_TOP_COUNT = 3;

const CATEGORY_POOLS = {
  all: [
    'Trending India videos 2026',
    'Cricket highlights India 2026',
    'Hindi comedy video latest 2026',
    'Indian vlog travel food 2026',
    'Bhojpuri New Song 2026',
    'Bollywood New Songs 2026',
    'New Hindi movie trailer 2026',
    'Tech review India 2026',
    'Viral shorts India 2026',
  ],
  bhojpuri: [
    'Bhojpuri New Song 2026',
    'Pawan Singh New Song 2026',
    'Khesari Lal Yadav New Song 2026',
    'Shilpi Raj New Bhojpuri Song',
    'Neelkamal Singh New Song 2026',
    'Arvind Akela Kallu New Song',
    'Pramod Premi Yadav New Song',
    'Ritesh Pandey New Bhojpuri Song',
    'Bhojpuri DJ Remix Song 2026',
    'Bhojpuri Sad Song 2026',
    'Wave Music Bhojpuri New Song',
    'T-Series Hamaar Bhojpuri New Song',
    'Saregama Hum Bhojpuri New Song',
    'Samar Singh New Bhojpuri Song',
    'Ankush Raja New Song 2026',
    'Gunjan Singh New Bhojpuri Song',
    'Tuntun Yadav New Song 2026',
  ],
  hindi: [
    'Bollywood New Songs 2026',
    'T-Series Latest Hindi Songs',
    'Arijit Singh Best Songs',
    'Jubin Nautiyal New Songs',
    'Neha Kakkar Hit Songs',
    'Bollywood Dance Hits 2026',
    '90s Bollywood Evergreen Songs',
    'Latest Hindi Film Songs 2026',
    'Atif Aslam Best Hindi Songs',
    'Shreya Ghoshal Hit Songs',
  ],
  romantic: [
    'Hindi Romantic Songs 2026',
    'Bollywood Love Songs 2026',
    'Arijit Singh Romantic Hits',
    'Jubin Nautiyal Love Songs',
    '90s Romantic Bollywood Songs',
    'Best Hindi Love Songs Ever',
    'Bhojpuri Romantic Song 2026',
    'Punjabi Romantic Songs 2026',
  ],
  dj: [
    'Hindi DJ Remix Party Songs 2026',
    'Bollywood Party Songs 2026',
    'Bhojpuri DJ Remix Song 2026',
    'Punjabi DJ Party Hits 2026',
    'Non Stop DJ Remix Song 2026',
    'Desi DJ Bass Boosted Songs',
    'Wedding Dance Songs Hindi DJ',
  ],
  punjabi: [
    'Punjabi New Song 2026',
    'Punjabi DJ Party Hits 2026',
    'Diljit Dosanjh Hit Songs',
    'AP Dhillon New Songs',
    'Karan Aujla New Song 2026',
    'Sidhu Moose Wala Best Songs',
    'Punjabi Romantic Songs 2026',
    'Latest Punjabi Hits 2026',
  ],
  sad: [
    'Hindi Sad Songs Heart Touching',
    'Arijit Singh Sad Songs',
    'Bhojpuri Sad Song 2026',
    'Pawan Singh Sad Song',
    'Khesari Lal Sad Song',
    'Punjabi Sad Songs Heart Touching',
    'Breakup Songs Hindi 2026',
    'Emotional Hindi Songs 2026',
  ],
};

function buildPoolForQuery(query: string): string[] {
  const q = query.toLowerCase();

  if (/(trending india|cricket highlights|comedy vlog|viral comedy|sports tech|entertainment news|gaming india)/.test(q)) {
    return [...CATEGORY_POOLS.all, ...CATEGORY_POOLS.hindi, ...CATEGORY_POOLS.bhojpuri];
  }
  if (/(romantic|love|pyar|ishq|रोमांटिक|लव|प्यार)/.test(q)) {
    return [...CATEGORY_POOLS.romantic, ...CATEGORY_POOLS.hindi, ...CATEGORY_POOLS.punjabi, ...CATEGORY_POOLS.bhojpuri];
  }
  if (/(dj|remix|party|dance|रीमिक्स|पार्टी|डांस)/.test(q)) {
    return [...CATEGORY_POOLS.dj, ...CATEGORY_POOLS.punjabi, ...CATEGORY_POOLS.bhojpuri, ...CATEGORY_POOLS.hindi];
  }
  if (/(sad|bewafa|dard|breakup|emotional|सैड|दर्द|बेवफा)/.test(q)) {
    return [...CATEGORY_POOLS.sad, ...CATEGORY_POOLS.hindi, ...CATEGORY_POOLS.bhojpuri, ...CATEGORY_POOLS.punjabi];
  }
  if (/(punjabi|पंजाबी|diljit|karan aujla|moose wala|ap dhillon)/.test(q)) {
    return [...CATEGORY_POOLS.punjabi, ...CATEGORY_POOLS.dj, ...CATEGORY_POOLS.hindi, ...CATEGORY_POOLS.bhojpuri];
  }
  if (/(hindi|bollywood|हिंदी|बॉलीवुड|arijit|jubin|neha kakkar|t-series latest hindi|90s)/.test(q)) {
    return [...CATEGORY_POOLS.hindi, ...CATEGORY_POOLS.romantic, ...CATEGORY_POOLS.dj, ...CATEGORY_POOLS.punjabi, ...CATEGORY_POOLS.bhojpuri];
  }
  if (/(bhojpuri|भोजपुरी|pawan|khesari|shilpi|neelkamal|kallu|pramod|ritesh|samar|ankush|gunjan|tuntun)/.test(q)) {
    return [...CATEGORY_POOLS.bhojpuri, ...CATEGORY_POOLS.hindi, ...CATEGORY_POOLS.punjabi, ...CATEGORY_POOLS.romantic, ...CATEGORY_POOLS.dj];
  }

  const clean = query.trim();
  return [
    `${clean} latest 2026`,
    `${clean} trending`,
    `${clean} video`,
    ...CATEGORY_POOLS.all,
  ];
}

function readSeenIds(): Set<string> {
  try {
    const raw = localStorage.getItem(SEEN_HISTORY_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

function saveSeenIds(ids: string[]) {
  try {
    const merged = Array.from(new Set([...Array.from(readSeenIds()), ...ids])).slice(-MAX_SEEN_IDS);
    localStorage.setItem(SEEN_HISTORY_KEY, JSON.stringify(merged));
  } catch {}
}

function prioritizeUnseenBelowTop(videos: FeedItem[]): FeedItem[] {
  const seen = readSeenIds();
  const topInstant = videos.slice(0, INSTANT_TOP_COUNT);
  const topIds = new Set(topInstant.map((v) => v.id));

  const rest = videos.slice(INSTANT_TOP_COUNT).filter((v) => !topIds.has(v.id));
  const strictlyFresh = rest.filter((v) => !seen.has(v.id));
  const olderFallback = rest.filter((v) => seen.has(v.id));

  for (let i = strictlyFresh.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [strictlyFresh[i], strictlyFresh[j]] = [strictlyFresh[j], strictlyFresh[i]];
  }

  const combined = [...topInstant, ...strictlyFresh, ...olderFallback];
  saveSeenIds(combined.slice(INSTANT_TOP_COUNT, INSTANT_TOP_COUNT + 25).map((v) => v.id));
  return combined;
}

export function useVideoFeed(query: string, sort: SearchSort = 'relevance') {
  const [feed, setFeed] = useState<FeedState>({ items: [], source: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const controllerRef = useRef<AbortController | null>(null);
  const nextPageTokenRef = useRef<string | null>(null);
  const activeQueryRef = useRef<string>(query);
  const poolRef = useRef<string[]>(buildPoolForQuery(query));
  const poolIndexRef = useRef<number>(0);
  const loadingMoreRef = useRef(false);
  const loadingTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;
    activeQueryRef.current = query;
    poolRef.current = buildPoolForQuery(query);
    nextPageTokenRef.current = null;
    poolIndexRef.current = 0;
    loadingMoreRef.current = false;
    setLoadingMore(false);
    setHasMore(true);
    setFeed({ items: [], source: 'loading' });

    loadFeed(query, controller.signal, sort)
      .then((page) => {
        if (controller.signal.aborted) return;
        nextPageTokenRef.current = page.nextPageToken || null;
        setHasMore(true);
        if (page.videos.length > 0) {
          setFeed({ items: prioritizeUnseenBelowTop(page.videos), source: 'live' });
        } else {
          setFeed({ items: prioritizeUnseenBelowTop(CURATED_SONGS), source: 'curated' });
        }
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        nextPageTokenRef.current = null;
        setHasMore(true);
        setFeed({ items: prioritizeUnseenBelowTop(CURATED_SONGS), source: 'curated' });
      });

    return () => {
      controller.abort();
      if (controllerRef.current === controller) controllerRef.current = null;
      if (loadingTimerRef.current) {
        window.clearTimeout(loadingTimerRef.current);
        loadingTimerRef.current = null;
      }
    };
  }, [query, sort, attempt]);

  const getNextPoolQuery = useCallback(() => {
    const pool = poolRef.current;
    const nextQ = pool[poolIndexRef.current % pool.length];
    poolIndexRef.current += 1;
    return nextQ;
  }, []);

  const loadMore = useCallback(() => {
    const controller = controllerRef.current;
    if (!controller || controller.signal.aborted || loadingMoreRef.current) return;

    loadingMoreRef.current = true;
    setLoadingMore(true);

    if (loadingTimerRef.current) window.clearTimeout(loadingTimerRef.current);
    loadingTimerRef.current = window.setTimeout(() => {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }, 10_000);

    const hasToken = Boolean(nextPageTokenRef.current);
    const targetQuery = hasToken ? activeQueryRef.current : getNextPoolQuery();
    const targetToken = hasToken ? nextPageTokenRef.current : undefined;

    if (!hasToken) {
      activeQueryRef.current = targetQuery;
    }

    const runLoad = async () => {
      let addedCount = 0;
      let nextToken: string | null = null;

      try {
        const page = await loadFeed(targetQuery, controller.signal, sort, targetToken);
        if (controller.signal.aborted) return;
        nextToken = page.nextPageToken || null;
        if (page.videos.length > 0) {
          setFeed((current) => {
            const known = new Set(current.items.map((item) => item.id));
            const fresh = page.videos.filter((item) => !known.has(item.id));
            if (fresh.length === 0) return current;
            addedCount = fresh.length;
            saveSeenIds(fresh.map((v) => v.id));
            return { items: [...current.items, ...fresh], source: 'live' };
          });
        }
      } catch {}

      if (!controller.signal.aborted && addedCount === 0) {
        for (let tries = 0; tries < 2 && addedCount === 0; tries += 1) {
          const backupQuery = getNextPoolQuery();
          activeQueryRef.current = backupQuery;
          try {
            const backupVideos = await searchVideos(backupQuery, sort);
            if (controller.signal.aborted) return;
            if (backupVideos.length > 0) {
              setFeed((current) => {
                const known = new Set(current.items.map((item) => item.id));
                const fresh = backupVideos.filter((item) => !known.has(item.id));
                if (fresh.length === 0) return current;
                addedCount = fresh.length;
                saveSeenIds(fresh.map((v) => v.id));
                return { items: [...current.items, ...fresh], source: 'live' };
              });
            }
          } catch {}
        }
        nextToken = null;
      }

      if (!controller.signal.aborted) {
        nextPageTokenRef.current = nextToken;
        setHasMore(true);
      }
    };

    void runLoad().finally(() => {
      if (loadingTimerRef.current) {
        window.clearTimeout(loadingTimerRef.current);
        loadingTimerRef.current = null;
      }
      loadingMoreRef.current = false;
      setLoadingMore(false);
    });
  }, [getNextPoolQuery, sort]);

  const appendRelatedFor = useCallback(async (playedItem: FeedItem) => {
    saveSeenIds([playedItem.id]);
    const cleanTitle = playedItem.title.split('|')[0].replace(/[#].*$/, '').trim();
    const relatedQuery = `${playedItem.channel} ${cleanTitle}`.trim();
    try {
      const related = await searchVideos(relatedQuery, 'relevance');
      if (related.length === 0) return;
      const seen = readSeenIds();
      setFeed((current) => {
        const known = new Set(current.items.map((item) => item.id));
        const freshRelated = related
          .filter((item) => !known.has(item.id) && !seen.has(item.id))
          .slice(0, 8);
        if (freshRelated.length === 0) return current;
        saveSeenIds(freshRelated.map((v) => v.id));
        const head = current.items.slice(0, INSTANT_TOP_COUNT);
        const tail = current.items.slice(INSTANT_TOP_COUNT);
        return {
          ...current,
          items: [...head, ...freshRelated, ...tail],
        };
      });
    } catch {}
  }, []);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return {
    items: feed.items,
    source: feed.source,
    retry,
    hasMore,
    loadingMore,
    loadMore,
    appendRelatedFor,
  };
}
