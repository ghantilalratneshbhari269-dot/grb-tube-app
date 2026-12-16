import {
  cleanupExpiredGrbMemory,
  getSearchFromDevice,
  getStreamFromDevice,
  saveSearchToDevice,
  saveStreamToDevice,
} from './grbMemory';

export type SearchSort = 'relevance' | 'date' | 'viewCount';

export interface FeedItem {
  id: string;
  title: string;
  channel: string;
  thumbnail: string;
  duration?: number;
  views?: number;
  uploaded?: number;
  audioUrl?: string;
}

export interface PlayerTrack {
  id: string;
  title: string;
  channel: string;
  thumbnail: string;
}

export interface SearchPage {
  videos: FeedItem[];
  nextPageToken: string | null;
}

export interface StreamLinks {
  audioUrl: string | null;
  videoUrl: string | null;
}

export const GRB_SERVER_URL = 'https://grb-music-server.onrender.com';

const PIPED_INSTANCES = [
  'https://pipedapi.kavin.rocks',
  'https://api.piped.private.coffee',
  'https://pipedapi.ducks.party',
  'https://pipedapi.adminforge.de',
];

const INVIDIOUS_INSTANCES = [
  'https://inv.nadeko.net',
  'https://invidious.nerdvpn.de',
  'https://invidious.tiekoetter.com',
];

const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{6,20}$/;

const FALLBACK_VIDEOS: FeedItem[] = [
  { id: 'h3r89B8y1m4', title: 'Lollipop Lagelu — Pawan Singh Superhit Bhojpuri Song', channel: 'Wave Music', thumbnail: 'https://i.ytimg.com/vi/h3r89B8y1m4/hqdefault.jpg', duration: 242, views: 250000000 },
  { id: '6w3-23w8140', title: 'Chhalakata Hamro Jawaniya — Pawan Singh, Kajal Raghwani', channel: 'Worldwide Records Bhojpuri', thumbnail: 'https://i.ytimg.com/vi/6w3-23w8140/hqdefault.jpg', duration: 238, views: 520000000 },
  { id: 'G2t2bX8rE9s', title: 'Raate Diya Butake — Pawan Singh, Amrapali Dubey', channel: 'Wave Music Express', thumbnail: 'https://i.ytimg.com/vi/G2t2bX8rE9s/hqdefault.jpg', duration: 255, views: 610000000 },
  { id: '9x8v7u6t5r4', title: 'Palang Sagwan Ke — Khesari Lal Yadav, Amrapali Dubey', channel: 'T-Series Hamaar Bhojpuri', thumbnail: 'https://i.ytimg.com/vi/9x8v7u6t5r4/hqdefault.jpg', duration: 220, views: 340000000 },
];

const SCROLL_VARIATIONS = [
  'new hit songs 2026',
  'latest dj remix song',
  'superhit video song',
  'trending music 2026',
  'nonstop dj songs',
  'viral video song',
];

// Wake Render server & clean expired device memory in background when app opens
if (typeof window !== 'undefined') {
  fetch(`${GRB_SERVER_URL}/health`, { mode: 'no-cors' }).catch(() => {});
  cleanupExpiredGrbMemory().catch(() => {});
}

// Warm up top tracks on server + device memory in background
export function prefetchTracksInBackground(videos: FeedItem[]): void {
  const ids = videos
    .slice(0, 5)
    .map((v) => v.id)
    .filter((id) => VIDEO_ID_PATTERN.test(id));
  if (ids.length === 0) return;

  fetch(`${GRB_SERVER_URL}/prefetch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ videoIds: ids }),
  }).catch(() => {});
}

export function thumbnailUrl(id: string): string {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

export function sortVideos(videos: FeedItem[], sort: SearchSort = 'relevance'): FeedItem[] {
  const copy = [...videos];
  if (sort === 'viewCount') {
    return copy.sort((a, b) => (b.views ?? 0) - (a.views ?? 0));
  }
  if (sort === 'date') {
    return copy.sort((a, b) => (b.uploaded ?? 0) - (a.uploaded ?? 0));
  }
  return copy;
}

async function fetchJsonWithTimeout(url: string, ms = 8000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function searchGrbServer(query: string, order: SearchSort, pageNum = 1): Promise<SearchPage> {
  const suffix =
    pageNum > 1
      ? ` ${SCROLL_VARIATIONS[(pageNum - 2) % SCROLL_VARIATIONS.length]}`
      : order === 'date'
      ? ' new latest 2026'
      : order === 'viewCount'
      ? ' superhit most viewed'
      : '';
  const searchQuery = `${query}${suffix}`.trim();
  const limit = pageNum === 1 ? 40 : 30;
  const url = `${GRB_SERVER_URL}/search?q=${encodeURIComponent(searchQuery)}&limit=${limit}`;

  const data = (await fetchJsonWithTimeout(url, 9000)) as { videos?: Array<Record<string, unknown>> };
  if (!Array.isArray(data.videos)) throw new Error('Invalid GRB server search');

  const videos: FeedItem[] = [];
  for (const item of data.videos) {
    const id = typeof item.id === 'string' ? item.id : '';
    if (!VIDEO_ID_PATTERN.test(id)) continue;
    videos.push({
      id,
      title: typeof item.title === 'string' ? item.title : 'GRB Song',
      channel: typeof item.channel === 'string' ? item.channel : 'GRB Music',
      thumbnail: thumbnailUrl(id),
      duration: typeof item.duration === 'number' ? item.duration : 0,
      views: typeof item.views === 'number' ? item.views : 0,
      uploaded: typeof item.uploaded === 'number' ? item.uploaded : 0,
    });
  }

  if (videos.length === 0) throw new Error('Empty GRB search');
  return {
    videos: sortVideos(videos, order),
    nextPageToken: `grb:${pageNum + 1}`,
  };
}

async function searchPiped(base: string, query: string, order: string, pageToken?: string): Promise<SearchPage> {
  const sort = order === 'date' ? 'date' : order === 'viewCount' ? 'views' : 'relevance';
  const url = pageToken
    ? (pageToken.startsWith('http') ? pageToken : `${base}${pageToken.startsWith('/') ? '' : '/search?'}${pageToken}`)
    : `${base}/search?q=${encodeURIComponent(query)}&filter=videos&sort=${sort}`;
  const data = (await fetchJsonWithTimeout(url, 6000)) as { items?: Array<Record<string, unknown>>; nextpage?: string };
  if (!Array.isArray(data.items)) throw new Error('Invalid Piped');
  const videos: FeedItem[] = [];
  for (const item of data.items) {
    const itemUrl = typeof item.url === 'string' ? item.url : '';
    if (!itemUrl.startsWith('/watch?v=')) continue;
    const id = itemUrl.slice('/watch?v='.length);
    if (!VIDEO_ID_PATTERN.test(id)) continue;
    videos.push({
      id,
      title: typeof item.title === 'string' ? item.title : '',
      channel: typeof item.uploaderName === 'string' ? item.uploaderName : '',
      thumbnail: thumbnailUrl(id),
      duration: typeof item.duration === 'number' ? item.duration : 0,
      views: typeof item.views === 'number' ? item.views : 0,
      uploaded: typeof item.uploaded === 'number' ? item.uploaded : 0,
    });
  }
  if (videos.length === 0) throw new Error('Empty Piped');
  return {
    videos,
    nextPageToken: typeof data.nextpage === 'string' && data.nextpage ? `piped:${data.nextpage}` : null,
  };
}

async function searchInvidious(base: string, query: string, order: string, page = 1): Promise<SearchPage> {
  const sortBy = order === 'date' ? 'date' : 'relevance';
  const url = `${base}/api/v1/search?q=${encodeURIComponent(query)}&type=video&page=${page}&sort_by=${sortBy}`;
  const data = await fetchJsonWithTimeout(url, 6000);
  if (!Array.isArray(data)) throw new Error('Invalid Invidious');
  const videos: FeedItem[] = [];
  for (const item of data as Array<Record<string, unknown>>) {
    if (item.type !== 'video') continue;
    const id = typeof item.videoId === 'string' ? item.videoId : '';
    if (!VIDEO_ID_PATTERN.test(id)) continue;
    videos.push({
      id,
      title: typeof item.title === 'string' ? item.title : '',
      channel: typeof item.author === 'string' ? item.author : '',
      thumbnail: thumbnailUrl(id),
      duration: typeof item.lengthSeconds === 'number' ? item.lengthSeconds : 0,
      views: typeof item.viewCount === 'number' ? item.viewCount : 0,
      uploaded: typeof item.published === 'number' ? item.published : 0,
    });
  }
  if (videos.length === 0) throw new Error('Empty Invidious');
  return {
    videos,
    nextPageToken: `inv:${page + 1}`,
  };
}

async function fetchFreshSearch(cleanQuery: string, order: SearchSort): Promise<SearchPage> {
  const page = await Promise.any([
    searchGrbServer(cleanQuery, order, 1),
    ...PIPED_INSTANCES.map((base) => searchPiped(base, cleanQuery, order)),
    ...INVIDIOUS_INSTANCES.map((base) => searchInvidious(base, cleanQuery, order, 1)),
  ]);
  if (page.videos.length > 0) {
    saveSearchToDevice(`${cleanQuery}:${order}`, page.videos).catch(() => {});
    prefetchTracksInBackground(page.videos);
  }
  return page;
}

export async function searchVideosPaginated(
  query: string,
  order: SearchSort = 'relevance',
  pageToken?: string | null
): Promise<SearchPage> {
  const cleanQuery = query.trim() || 'Bhojpuri new hit songs 2026';
  try {
    if (pageToken?.startsWith('grb:')) {
      const pageNum = Number(pageToken.slice('grb:'.length)) || 2;
      return await searchGrbServer(cleanQuery, order, pageNum);
    }
    if (!pageToken) {
      // 1. Check on-device GRB Memory first for 0ms instant response
      const cachedVideos = await getSearchFromDevice<FeedItem[]>(`${cleanQuery}:${order}`);
      if (Array.isArray(cachedVideos) && cachedVideos.length > 0) {
        // Refresh cache silently in background for next time
        fetchFreshSearch(cleanQuery, order).catch(() => {});
        prefetchTracksInBackground(cachedVideos);
        return {
          videos: sortVideos(cachedVideos, order),
          nextPageToken: 'grb:2',
        };
      }

      // 2. Otherwise race GRB Server + Piped + Invidious and save to device memory
      return await fetchFreshSearch(cleanQuery, order);
    }
  } catch {}

  try {
    if (pageToken?.startsWith('piped:')) {
      const token = pageToken.slice('piped:'.length);
      return await Promise.any(PIPED_INSTANCES.map((base) => searchPiped(base, cleanQuery, order, token)));
    }
    if (pageToken?.startsWith('inv:')) {
      const page = Number(pageToken.slice('inv:'.length)) || 2;
      return await Promise.any(INVIDIOUS_INSTANCES.map((base) => searchInvidious(base, cleanQuery, order, page)));
    }
  } catch {}

  return { videos: FALLBACK_VIDEOS, nextPageToken: 'grb:2' };
}

export const searchVideosPage = searchVideosPaginated;

export async function searchVideos(
  query: string,
  order: SearchSort = 'relevance'
): Promise<FeedItem[]> {
  const page = await searchVideosPaginated(query, order);
  return page.videos;
}

const inFlightStreamRequests = new Map<string, Promise<StreamLinks>>();

export async function fetchStreamLinks(videoId: string): Promise<StreamLinks> {
  if (!VIDEO_ID_PATTERN.test(videoId)) {
    return { audioUrl: null, videoUrl: null };
  }

  // 1. Instant lookup from on-device GRB Memory (zero delay on Home/Power button)
  const cached = await getStreamFromDevice(videoId);
  if (cached && (cached.audioUrl || cached.videoUrl)) {
    return {
      audioUrl: cached.audioUrl,
      videoUrl: cached.videoUrl,
    };
  }

  if (inFlightStreamRequests.has(videoId)) {
    return inFlightStreamRequests.get(videoId)!;
  }

  const reqPromise = (async (): Promise<StreamLinks> => {
    try {
      const data = (await fetchJsonWithTimeout(
        `${GRB_SERVER_URL}/stream/${encodeURIComponent(videoId)}`,
        12000
      )) as {
        title?: string;
        channel?: string;
        duration?: number;
        audioUrl?: string | null;
        videoUrl?: string | null;
      };

      const links: StreamLinks = {
        audioUrl: typeof data.audioUrl === 'string' && data.audioUrl ? data.audioUrl : null,
        videoUrl: typeof data.videoUrl === 'string' && data.videoUrl ? data.videoUrl : null,
      };

      if (links.audioUrl || links.videoUrl) {
        saveStreamToDevice({
          id: videoId,
          title: data.title || '',
          channel: data.channel || '',
          duration: data.duration || 0,
          audioUrl: links.audioUrl,
          videoUrl: links.videoUrl || `${GRB_SERVER_URL}/video/${videoId}`,
        }).catch(() => {});
      }

      return links;
    } catch {
      return { audioUrl: null, videoUrl: null };
    } finally {
      inFlightStreamRequests.delete(videoId);
    }
  })();

  inFlightStreamRequests.set(videoId, reqPromise);
  return reqPromise;
}

export async function fetchDirectAudioUrl(videoId: string): Promise<string | null> {
  const links = await fetchStreamLinks(videoId);
  return links.audioUrl;
}
