import { DEFAULT_FEED_QUERY } from '@/data/feed';
import { searchVideosPage, sortVideos, type SearchPage, type SearchSort, type Video } from '@/lib/youtube';

const HOME_FEED_QUERIES = ['Bhojpuri hit songs 2026', 'Bhojpuri new song latest', 'Bhojpuri trending songs'];

async function fetchHomeFeed(signal?: AbortSignal): Promise<SearchPage> {
  const results = await Promise.allSettled(HOME_FEED_QUERIES.map((query) => searchVideosPage(query, signal)));
  const unique = new Map<string, Video>();
  let nextPageToken: string | null = null;
  for (const result of results) {
    if (result.status !== 'fulfilled') continue;
    for (const video of result.value.videos) {
      if (!unique.has(video.id)) unique.set(video.id, video);
    }
    nextPageToken ??= result.value.nextPageToken;
  }
  if (unique.size === 0) throw new Error('No home feed results');
  return { videos: sortVideos([...unique.values()], 'views'), nextPageToken };
}

export function loadFeed(
  query: string,
  signal?: AbortSignal,
  sort: SearchSort = 'relevance',
  pageToken?: string
): Promise<SearchPage> {
  return query === DEFAULT_FEED_QUERY && sort === 'relevance' && !pageToken
    ? fetchHomeFeed(signal)
    : searchVideosPage(query, signal, sort, pageToken);
}
