const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const PIPED_INSTANCES = [
  "https://pipedapi.kavin.rocks",
  "https://api.piped.private.coffee",
  "https://pipedapi.ducks.party",
  "https://pipedapi.leptons.xyz",
  "https://pipedapi.reallyaweso.me",
  "https://pipedapi.adminforge.de",
  "https://pipedapi.orangenet.cc",
];

const INVIDIOUS_INSTANCES = [
  "https://inv.nadeko.net",
  "https://invidious.nerdvpn.de",
  "https://yt.chocolatemoo53.com",
  "https://invidious.materialio.us",
  "https://invidious.tiekoetter.com",
  "https://invidious.private.coffee",
  "https://invidious.reallyaweso.me",
];

const REQUEST_TIMEOUT_MS = 6000;
const MAX_QUERY_LENGTH = 200;
const MAX_PAGE_TOKEN_LENGTH = 4096;
const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{6,20}$/;

type SearchOrder = "relevance" | "date" | "viewCount";
type Provider = "piped" | "invidious";

interface Video {
  id: string;
  title: string;
  channel: string;
  thumbnail: string | null;
  duration: number;
  views: number;
  uploaded: number;
}

interface ProviderPage {
  videos: Video[];
  nextPageToken: string | null;
}

interface PageToken {
  provider: Provider;
  value: string;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=300",
    },
  });
}

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Upstream responded with ${res.status}`);
  return res.json();
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function parseUploaded(value: unknown): number {
  const text = asString(value);
  if (!text) return 0;
  const match = text.match(/^(\d+)\s+(second|minute|hour|day|week|month|year)s?\s+ago/i);
  if (!match) return 0;
  const unitSeconds: Record<string, number> = {
    second: 1,
    minute: 60,
    hour: 3600,
    day: 86400,
    week: 604800,
    month: 2592000,
    year: 31536000,
  };
  return Date.now() - Number(match[1]) * unitSeconds[match[2].toLowerCase()] * 1000;
}

function pipedToVideo(item: Record<string, unknown>): Video | null {
  const url = asString(item.url);
  if (!url.startsWith("/watch?v=")) return null;
  const id = url.slice("/watch?v=".length);
  if (!VIDEO_ID_PATTERN.test(id)) return null;
  return {
    id,
    title: asString(item.title),
    channel: asString(item.uploaderName),
    thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    duration: asNumber(item.duration),
    views: asNumber(item.views),
    uploaded: parseUploaded(item.uploadedDate ?? item.uploaded),
  };
}

function invidiousToVideo(item: Record<string, unknown>): Video | null {
  if (item.type !== "video") return null;
  const id = asString(item.videoId);
  if (!VIDEO_ID_PATTERN.test(id)) return null;
  return {
    id,
    title: asString(item.title),
    channel: asString(item.author),
    thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    duration: asNumber(item.lengthSeconds),
    views: asNumber(item.viewCount),
    uploaded: parseUploaded(item.publishedText),
  };
}

function encodePageToken(token: PageToken): string {
  return btoa(JSON.stringify(token));
}

function decodePageToken(value: string): PageToken {
  const decoded = JSON.parse(atob(value)) as Partial<PageToken>;
  if ((decoded.provider !== "piped" && decoded.provider !== "invidious") || typeof decoded.value !== "string") {
    throw new Error("Invalid page token");
  }
  return decoded as PageToken;
}

function pipedSort(order: SearchOrder): string {
  if (order === "date") return "date";
  if (order === "viewCount") return "views";
  return "relevance";
}

function pipedPageUrl(base: string, value: string): string {
  if (value.startsWith("http")) return value;
  if (value.startsWith("/")) return `${base}${value}`;
  if (value.startsWith("?")) return `${base}/search${value}`;
  return `${base}/search?${value}`;
}

async function searchOnPiped(
  base: string,
  query: string,
  order: SearchOrder,
  pageToken?: string
): Promise<ProviderPage> {
  const url = pageToken
    ? pipedPageUrl(base, pageToken)
    : `${base}/search?q=${encodeURIComponent(query)}&filter=videos&sort=${pipedSort(order)}`;
  const data = (await getJson(url)) as { items?: unknown; nextpage?: unknown };
  if (!Array.isArray(data.items)) throw new Error("Unexpected Piped response");
  const videos = data.items
    .map((item) => pipedToVideo(item as Record<string, unknown>))
    .filter((video): video is Video => video !== null);
  if (videos.length === 0) throw new Error("No Piped results");
  const nextpage = asString(data.nextpage);
  return {
    videos,
    nextPageToken: nextpage ? encodePageToken({ provider: "piped", value: nextpage }) : null,
  };
}

async function searchOnInvidious(
  base: string,
  query: string,
  order: SearchOrder,
  pageToken?: string
): Promise<ProviderPage> {
  const page = pageToken ? Number(pageToken) : 1;
  if (!Number.isInteger(page) || page < 1) throw new Error("Invalid Invidious page");
  const params = new URLSearchParams({
    q: query,
    type: "video",
    page: String(page),
    sort_by: order === "date" ? "date" : "relevance",
  });
  const data = await getJson(`${base}/api/v1/search?${params.toString()}`);
  if (!Array.isArray(data)) throw new Error("Unexpected Invidious response");
  const videos = data
    .map((item) => invidiousToVideo(item as Record<string, unknown>))
    .filter((video): video is Video => video !== null);
  if (videos.length === 0) throw new Error("No Invidious results");
  return {
    videos,
    nextPageToken: encodePageToken({ provider: "invidious", value: String(page + 1) }),
  };
}

async function audioFromPiped(base: string, videoId: string): Promise<string> {
  const data = (await getJson(`${base}/streams/${videoId}`)) as {
    audioStreams?: Array<{ url?: string; mimeType?: string; bitrate?: number }>;
  };
  const streams = Array.isArray(data.audioStreams) ? data.audioStreams : [];
  const valid = streams
    .filter((s) => typeof s.url === "string" && s.url.startsWith("http"))
    .sort((a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0));
  const m4a = valid.find((s) => (s.mimeType ?? "").includes("mp4"));
  const chosen = m4a ?? valid[0];
  if (!chosen?.url) throw new Error("No Piped audio stream");
  return chosen.url;
}

async function audioFromInvidious(base: string, videoId: string): Promise<string> {
  const data = (await getJson(`${base}/api/v1/videos/${videoId}`)) as {
    adaptiveFormats?: Array<{ url?: string; type?: string; bitrate?: string | number }>;
  };
  const formats = Array.isArray(data.adaptiveFormats) ? data.adaptiveFormats : [];
  const valid = formats.filter(
    (f) => typeof f.url === "string" && f.url.startsWith("http") && (f.type ?? "").startsWith("audio/")
  );
  const m4a = valid.find((f) => (f.type ?? "").includes("audio/mp4"));
  const chosen = m4a ?? valid[0];
  if (!chosen?.url) throw new Error("No Invidious audio stream");
  return chosen.url;
}

async function firstSuccess<T>(tasks: Promise<T>[]): Promise<T> {
  try {
    return await Promise.any(tasks);
  } catch {
    throw new Error("All YouTube sources failed");
  }
}

async function handleSearch(query: string, order: SearchOrder, rawPageToken: string): Promise<Response> {
  if (rawPageToken.length > MAX_PAGE_TOKEN_LENGTH) return json({ error: "Invalid page token" }, 400);
  const decoded = rawPageToken ? decodePageToken(rawPageToken) : null;
  let page: ProviderPage;
  if (decoded?.provider === "piped") {
    page = await firstSuccess(PIPED_INSTANCES.map((base) => searchOnPiped(base, query, order, decoded.value)));
  } else if (decoded?.provider === "invidious") {
    page = await firstSuccess(INVIDIOUS_INSTANCES.map((base) => searchOnInvidious(base, query, order, decoded.value)));
  } else {
    page = await firstSuccess([
      ...PIPED_INSTANCES.map((base) => searchOnPiped(base, query, order)),
      ...INVIDIOUS_INSTANCES.map((base) => searchOnInvidious(base, query, order)),
    ]);
  }
  return json(page);
}

async function handleAudio(videoId: string): Promise<Response> {
  if (!VIDEO_ID_PATTERN.test(videoId)) return json({ error: "Invalid video id" }, 400);
  const audioUrl = await firstSuccess([
    ...PIPED_INSTANCES.map((base) => audioFromPiped(base, videoId)),
    ...INVIDIOUS_INSTANCES.map((base) => audioFromInvidious(base, videoId)),
  ]);
  return json({ audioUrl });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    if (url.pathname.endsWith("/audio")) {
      const videoId = (url.searchParams.get("id") ?? "").trim();
      return await handleAudio(videoId);
    }

    if (!url.pathname.endsWith("/search")) return json({ error: "Not found" }, 404);

    const query = (url.searchParams.get("q") ?? "").trim();
    if (!query || query.length > MAX_QUERY_LENGTH) return json({ error: "Invalid search query" }, 400);

    const requestedOrder = url.searchParams.get("order") ?? "relevance";
    const order: SearchOrder = requestedOrder === "date" || requestedOrder === "viewCount"
      ? requestedOrder
      : "relevance";
    return await handleSearch(query, order, url.searchParams.get("pageToken") ?? "");
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return json({ error: message }, 502);
  }
});
