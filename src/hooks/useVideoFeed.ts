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
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const nextPageTokenRef = useRef<string | null>(null);
  const loadingMoreRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;
    nextPageTokenRef.current = null;
    loadingMoreRef.current = false;
    setLoadingMore(false);
    setHasMore(false);
    setFeed({ items: [], source: 'loading' });

    loadFeed(query, controller.signal, sort)
      .then((page) => {
        if (controller.signal.aborted) return;
        nextPageTokenRef.current = page.nextPageToken;
        setHasMore(Boolean(page.nextPageToken));
        if (page.videos.length > 0) {
          setFeed({ items: prioritizeUnseenBelowTop(page.videos), source: 'live' });
        } else {
          setFeed({ items: prioritizeUnseenBelowTop(CURATED_SONGS), source: 'curated' });
        }
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        nextPageTokenRef.current = null;
        setHasMore(false);
        setFeed({ items: prioritizeUnseenBelowTop(CURATED_SONGS), source: 'curated' });
      });

    return () => {
      controller.abort();
      if (controllerRef.current === controller) controllerRef.current = null;
    };
  }, [query, sort, attempt]);

  const loadMore = useCallback(() => {
    const controller = controllerRef.current;
    const pageToken = nextPageTokenRef.current;
    if (!controller || controller.signal.aborted || !pageToken || loadingMoreRef.current) return;

    loadingMoreRef.current = true;
    setLoadingMore(true);
    loadFeed(query, controller.signal, sort, pageToken)
      .then((page) => {
        if (controller.signal.aborted) return;
        const seen = readSeenIds();
        setFeed((current) => {
          const known = new Set(current.items.map((item) => item.id));
          const unseen = page.videos.filter((item) => !known.has(item.id) && !seen.has(item.id));
          const fallback = page.videos.filter((item) => !known.has(item.id) && seen.has(item.id));
          const toAdd = unseen.length > 0 ? unseen : fallback;
          saveSeenIds(toAdd.map((v) => v.id));
          return { ...current, items: [...current.items, ...toAdd] };
        });
        nextPageTokenRef.current = page.nextPageToken;
        setHasMore(Boolean(page.nextPageToken));
      })
      .catch(() => {
        if (!controller.signal.aborted) setHasMore(false);
      })
      .finally(() => {
        loadingMoreRef.current = false;
        setLoadingMore(false);
      });
  }, [query, sort]);

  const appendRelatedFor = useCallback(async (playedItem: FeedItem) => {
    saveSeenIds([playedItem.id]);
    const cleanTitle = playedItem.title.split('|')[0].replace(/[#].*$/, '').trim();
    const relatedQuery = `${playedItem.channel} ${cleanTitle} new song 2026`.trim();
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

