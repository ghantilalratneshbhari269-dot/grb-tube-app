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

const SAAVN_API_INSTANCES = [
  'https://saavn.dev/api',
  'https://jiosaavn-api-privatecvc2.vercel.app',
  'https://saavn.me',
];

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

const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{4,30}$/;
const audioUrlMemoryCache = new Map<string, string>();
const titleMemoryCache = new Map<string, string>();

const FALLBACK_VIDEOS: FeedItem[] = [
  { id: 'c1y0X86w3c4', title: 'सड़िया — पवन सिंह, शिवानी सिंह', channel: 'Aadishakti Films', thumbnail: 'https://i.ytimg.com/vi/c1y0X86w3c4/hqdefault.jpg' },
  { id: 'Z08s_P_B52k', title: 'बबुआन — पवन सिंह, शिल्पी राज, चांदनी सिंह', channel: 'Sur Music', thumbnail: 'https://i.ytimg.com/vi/Z08s_P_B52k/hqdefault.jpg' },
  { id: 'u73sN-nQ2E4', title: 'Sorry Sorry — पवन सिंह, काजल राघवानी', channel: 'Worldwide Records Bhojpuri', thumbnail: 'https://i.ytimg.com/vi/u73sN-nQ2E4/hqdefault.jpg' },
  { id: '18w7f6e-i2g', title: 'चूल्हा अलगे जरी — पवन सिंह, शिवानी सिंह', channel: 'Meera Music', thumbnail: 'https://i.ytimg.com/vi/18w7f6e-i2g/hqdefault.jpg' },
  { id: 'yM6g57iK5_Q', title: 'कमर में दागी — खेसारी लाल यादव, शिल्पी राज', channel: 'Aaradhya Films', thumbnail: 'https://i.ytimg.com/vi/yM6g57iK5_Q/hqdefault.jpg' },
  { id: '3o9d6S_C31E', title: 'हमरो उमर लाग जाए — पवन सिंह, गरिमा परिहार', channel: 'Worldwide Records Bhojpuri', thumbnail: 'https://i.ytimg.com/vi/3o9d6S_C31E/hqdefault.jpg' },
  { id: '4f_9p7B6m3U', title: 'राते दिया बुताके — पवन सिंह, आम्रपाली दुबे', channel: 'Wave Music Express', thumbnail: 'https://i.ytimg.com/vi/4f_9p7B6m3U/hqdefault.jpg' },
  { id: 'e_k1K8v7y_8', title: 'टूट जाई पलंग राजा जी — खेसारी लाल यादव', channel: 'PBR MUSIC', thumbnail: 'https://i.ytimg.com/vi/e_k1K8v7y_8/hqdefault.jpg' },
];

export function thumbnailUrl(id: string): string {
  if (id.startsWith('saavn_')) {
    return 'https://i.ytimg.com/vi/c1y0X86w3c4/hqdefault.jpg';
  }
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

async function fetchJsonWithTimeout(url: string, ms = 7000): Promise<unknown> {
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

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function normalizeAudioLink(rawUrl: string): string {
  const httpsUrl = rawUrl.replace(/^http:\/\//i, 'https://');
  // Replace restricted saavncdn subdomains with direct public CDN host
  return httpsUrl.replace(/^https:\/\/aac\.saavncdn\.com/i, 'https://sklktcdnems03.cdnsrv.jio.com/aac.saavncdn.com');
}

function extractBestSaavnStream(downloadUrl?: Array<{ url?: string; link?: string; quality?: string }>): string | null {
  if (!Array.isArray(downloadUrl) || downloadUrl.length === 0) return null;
  const best =
    downloadUrl.find((u) => u.quality === '160kbps') ??
    downloadUrl.find((u) => u.quality === '320kbps') ??
    downloadUrl.find((u) => u.quality === '96kbps') ??
    downloadUrl[downloadUrl.length - 1];
  const link = best?.url ?? best?.link;
  if (typeof link === 'string' && link.startsWith('http')) {
    return normalizeAudioLink(link);
  }
  return null;
}

function extractBestSaavnImage(image?: Array<{ url?: string; link?: string; quality?: string }>): string {
  if (!Array.isArray(image) || image.length === 0) return 'https://i.ytimg.com/vi/c1y0X86w3c4/hqdefault.jpg';
  const best =
    image.find((img) => img.quality === '500x500') ??
    image[image.length - 1];
  const link = best?.url ?? best?.link;
  return typeof link === 'string' && link.startsWith('http')
    ? link.replace(/^http:\/\//i, 'https://')
    : 'https://i.ytimg.com/vi/c1y0X86w3c4/hqdefault.jpg';
}

async function searchSaavnSongsPage(query: string, page = 1): Promise<SearchPage> {
  const cleaned = query.replace(/[#@|]/g, ' ').replace(/\s+/g, ' ').trim() || 'Bhojpuri hits';
  return await Promise.any(
    SAAVN_API_INSTANCES.map(async (base) => {
      const res = (await fetchJsonWithTimeout(
        `${base}/search/songs?query=${encodeURIComponent(cleaned)}&page=${page}&limit=20`,
        6500
      )) as {
        data?: {
          results?: Array<{
            id?: string;
            name?: string;
            title?: string;
            duration?: number | string;
            playCount?: number | string;
            year?: string;
            primaryArtists?: string;
            artists?: { primary?: Array<{ name?: string }> };
            image?: Array<{ url?: string; link?: string; quality?: string }>;
            downloadUrl?: Array<{ url?: string; link?: string; quality?: string }>;
          }>;
        };
      };

      const results = res?.data?.results ?? [];
      const videos: FeedItem[] = [];

      for (const song of results) {
        const rawId = typeof song.id === 'string' ? song.id : '';
        const streamUrl = extractBestSaavnStream(song.downloadUrl);
        if (!rawId || !streamUrl) continue;

        const id = `saavn_${rawId}`;
        const rawTitle = typeof song.name === 'string' ? song.name : typeof song.title === 'string' ? song.title : 'Bhojpuri Song';
        const title = decodeHtmlEntities(rawTitle);

        let artist = typeof song.primaryArtists === 'string' ? song.primaryArtists : '';
        if (!artist && Array.isArray(song.artists?.primary)) {
          artist = song.artists!.primary.map((a) => a.name).filter(Boolean).join(', ');
        }
        const channel = decodeHtmlEntities(artist || 'GRB Music');
        const thumb = extractBestSaavnImage(song.image);

        audioUrlMemoryCache.set(id, streamUrl);
        titleMemoryCache.set(id, title);

        videos.push({
          id,
          title,
          channel,
          thumbnail: thumb,
          duration: Number(song.duration) || 0,
          views: Number(song.playCount) || 0,
          uploaded: Number(song.year) || 2026,
          audioUrl: streamUrl,
        });
      }

      if (videos.length === 0) throw new Error('Empty Saavn');
      return {
        videos,
        nextPageToken: `saavn:${page + 1}`,
      };
    })
  );
}

function cleanSongQuery(rawTitle: string): string {
  return rawTitle
    .split('|')[0]
    .replace(/\(.*?\)|\[.*?\]/g, '')
    .replace(/official\s*(video|audio|song|mv)|latest\s*bhojpuri\s*song|new\s*bhojpuri\s*song|2025|2026|hd|4k/gi, '')
    .replace(/[#@].*$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function searchSaavnAudioUrl(songQuery: string): Promise<string | null> {
  const cleaned = cleanSongQuery(songQuery);
  if (!cleaned) return null;
  try {
    const page = await searchSaavnSongsPage(cleaned, 1);
    return page.videos[0]?.audioUrl ?? null;
  } catch {
    return null;
  }
}

async function fetchVideoTitleFromOEmbed(videoId: string): Promise<string | null> {
  if (titleMemoryCache.has(videoId)) return titleMemoryCache.get(videoId) ?? null;
  try {
    const data = (await fetchJsonWithTimeout(
      `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&format=json`,
      5000
    )) as { title?: string };
    if (typeof data?.title === 'string' && data.title.trim()) {
      titleMemoryCache.set(videoId, data.title.trim());
      return data.title.trim();
    }
  } catch {}
  return null;
}

async function searchPiped(base: string, query: string, order: string, pageToken?: string): Promise<SearchPage> {
  const sort = order === 'date' ? 'date' : order === 'viewCount' ? 'views' : 'relevance';
  const url = pageToken
    ? (pageToken.startsWith('http') ? pageToken : `${base}${pageToken.startsWith('/') ? '' : '/search?'}${pageToken}`)
    : `${base}/search?q=${encodeURIComponent(query)}&filter=videos&sort=${sort}`;
  const data = (await fetchJsonWithTimeout(url)) as { items?: Array<Record<string, unknown>>; nextpage?: string };
  if (!Array.isArray(data.items)) throw new Error('Invalid Piped');
  const videos: FeedItem[] = [];
  for (const item of data.items) {
    const itemUrl = typeof item.url === 'string' ? item.url : '';
    if (!itemUrl.startsWith('/watch?v=')) continue;
    const id = itemUrl.slice('/watch?v='.length);
    if (!VIDEO_ID_PATTERN.test(id)) continue;
    const title = typeof item.title === 'string' ? item.title : '';
    if (title) titleMemoryCache.set(id, title);
    videos.push({
      id,
      title,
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
  const data = await fetchJsonWithTimeout(url);
  if (!Array.isArray(data)) throw new Error('Invalid Invidious');
  const videos: FeedItem[] = [];
  for (const item of data as Array<Record<string, unknown>>) {
    if (item.type !== 'video') continue;
    const id = typeof item.videoId === 'string' ? item.videoId : '';
    if (!VIDEO_ID_PATTERN.test(id)) continue;
    const title = typeof item.title === 'string' ? item.title : '';
    if (title) titleMemoryCache.set(id, title);
    videos.push({
      id,
      title,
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

export async function searchVideosPaginated(
  query: string,
  order: SearchSort = 'relevance',
  pageToken?: string | null
): Promise<SearchPage> {
  const cleanQuery = query.trim() || 'Bhojpuri hit songs';
  for (const fb of FALLBACK_VIDEOS) {
    titleMemoryCache.set(fb.id, fb.title);
  }

  try {
    if (pageToken?.startsWith('saavn:')) {
      const page = Number(pageToken.slice('saavn:'.length)) || 2;
      return await searchSaavnSongsPage(cleanQuery, page);
    }
    if (pageToken?.startsWith('piped:')) {
      const token = pageToken.slice('piped:'.length);
      return await Promise.any(PIPED_INSTANCES.map((base) => searchPiped(base, cleanQuery, order, token)));
    }
    if (pageToken?.startsWith('inv:')) {
      const page = Number(pageToken.slice('inv:'.length)) || 2;
      return await Promise.any(INVIDIOUS_INSTANCES.map((base) => searchInvidious(base, cleanQuery, order, page)));
    }

    return await searchSaavnSongsPage(cleanQuery, 1);
  } catch {
    try {
      return await Promise.any([
        ...PIPED_INSTANCES.map((base) => searchPiped(base, cleanQuery, order)),
        ...INVIDIOUS_INSTANCES.map((base) => searchInvidious(base, cleanQuery, order, 1)),
      ]);
    } catch {
      return { videos: FALLBACK_VIDEOS, nextPageToken: null };
    }
  }
}

export const searchVideosPage = searchVideosPaginated;

export async function searchVideos(
  query: string,
  order: SearchSort = 'relevance'
): Promise<FeedItem[]> {
  const page = await searchVideosPaginated(query, order);
  return page.videos;
}

export async function fetchDirectAudioUrl(videoId: string): Promise<string | null> {
  if (!VIDEO_ID_PATTERN.test(videoId)) return null;
  if (audioUrlMemoryCache.has(videoId)) {
    return audioUrlMemoryCache.get(videoId) ?? null;
  }

  let songTitle = titleMemoryCache.get(videoId) ?? null;
  if (!songTitle && !videoId.startsWith('saavn_')) {
    songTitle = await fetchVideoTitleFromOEmbed(videoId);
  }

  if (songTitle) {
    const saavnStream = await searchSaavnAudioUrl(songTitle);
    if (saavnStream) {
      audioUrlMemoryCache.set(videoId, saavnStream);
      return saavnStream;
    }
  }

  if (videoId.startsWith('saavn_')) return null;

  try {
    const fallbackStream = await Promise.any([
      ...PIPED_INSTANCES.map(async (base) => {
        const data = (await fetchJsonWithTimeout(`${base}/streams/${videoId}`, 6000)) as {
          audioStreams?: Array<{ url?: string; mimeType?: string; bitrate?: number }>;
        };
        const list = (data.audioStreams ?? [])
          .filter((s) => typeof s.url === 'string' && s.url.startsWith('http'))
          .sort((a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0));
        const chosen = list.find((s) => (s.mimeType ?? '').includes('mp4')) ?? list[0];
        if (!chosen?.url) throw new Error('No audio');
        return chosen.url;
      }),
      ...INVIDIOUS_INSTANCES.map(async (base) => {
        const data = (await fetchJsonWithTimeout(`${base}/api/v1/videos/${videoId}`, 6000)) as {
          adaptiveFormats?: Array<{ url?: string; type?: string }>;
        };
        const list = (data.adaptiveFormats ?? []).filter(
          (f) => typeof f.url === 'string' && f.url.startsWith('http') && (f.type ?? '').startsWith('audio/')
        );
        const chosen = list.find((f) => (f.type ?? '').includes('audio/mp4')) ?? list[0];
        if (!chosen?.url) throw new Error('No audio');
        return `${base}/latest_version?id=${videoId}&itag=140`;
      }),
    ]);
    if (fallbackStream) {
      audioUrlMemoryCache.set(videoId, fallbackStream);
      return fallbackStream;
    }
  } catch {}

  return null;
}
