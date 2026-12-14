import { useCallback, useEffect, useRef, useState } from 'react';
import { CURATED_SONGS } from '@/data/curated';
import { loadFeed } from '@/lib/homeFeed';
import type { FeedItem, SearchSort } from '@/lib/youtube';

export type FeedSource = 'loading' | 'live' | 'curated';

interface FeedState {
  items: FeedItem[];
  source: FeedSource;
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
        setFeed(
          page.videos.length > 0
            ? { items: page.videos, source: 'live' }
            : { items: CURATED_SONGS, source: 'curated' }
        );
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        nextPageTokenRef.current = null;
        setHasMore(false);
        setFeed({ items: CURATED_SONGS, source: 'curated' });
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
        setFeed((current) => {
          const known = new Set(current.items.map((item) => item.id));
          const fresh = page.videos.filter((item) => !known.has(item.id));
          return { ...current, items: [...current.items, ...fresh] };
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

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return { items: feed.items, source: feed.source, retry, hasMore, loadingMore, loadMore };
}
