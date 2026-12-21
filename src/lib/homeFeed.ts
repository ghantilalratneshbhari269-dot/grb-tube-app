import { DEFAULT_FEED_QUERY } from '@/data/feed';
import {
  searchVideosPaginated,
  sortVideos,
  type FeedItem,
  type SearchPage,
  type SearchSort,
} from '@/lib/youtube';

const HOME_FEED_QUERIES = [
  'Trending India videos 2026',
  'New Bhojpuri Hindi songs 2026',
  'Cricket highlights India comedy vlog 2026',
];

async function fetchHomeFeed(): Promise<SearchPage> {
  const results = await Promise.allSettled(
    HOME_FEED_QUERIES.map((query) => searchVideosPaginated(query, 'relevance'))
  );

  const unique = new Map<string, FeedItem>();
  let nextPageToken: string | null = null;

  for (const result of results) {
    if (result.status !== 'fulfilled') continue;
    for (const video of result.value.videos) {
      if (!unique.has(video.id)) unique.set(video.id, video);
    }
    nextPageToken ??= result.value.nextPageToken;
  }

  return {
    videos: sortVideos([...unique.values()], 'viewCount'),
    nextPageToken,
  };
}

export function loadFeed(
  query: string,
  _signal?: AbortSignal,
  sort: SearchSort = 'relevance',
  pageToken?: string
): Promise<SearchPage> {
  return query === DEFAULT_FEED_QUERY && sort === 'relevance' && !pageToken
    ? fetchHomeFeed()
    : searchVideosPaginated(query, sort, pageToken);
}
