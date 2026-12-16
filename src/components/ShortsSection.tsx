import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronsDown, Heart, Loader2, RefreshCw, Share2, Volume2, VolumeX, Zap } from 'lucide-react';
import { searchVideos, type FeedItem } from '@/lib/youtube';
import { usePlayer } from '@/context/playerContext';

const SHORTS_TABS = [
  { label: 'भोजपुरी शॉर्ट्स', query: 'Bhojpuri song 30 second status reel vertical #shorts' },
  { label: 'हिंदी शॉर्ट्स', query: 'Hindi Bollywood song 30 second status reel #shorts' },
  { label: 'डांस & DJ', query: 'Bhojpuri Hindi dance reel 15 second #shorts' },
  { label: 'कॉमेडी & शायरी', query: 'Hindi Bhojpuri comedy shayari 30 sec #shorts' },
];

function parseDurationSeconds(dur?: string): number | null {
  if (!dur) return null;
  const parts = dur.trim().split(':').map((n) => Number(n));
  if (parts.some((n) => Number.isNaN(n))) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

function filterGenuineShorts(items: FeedItem[]): FeedItem[] {
  const longTitlePattern =
    /(full video|full song|mashup|jukebox|non[\s-]?stop|audio song|lyrical video|full hd|4k video|movie|episode)/i;

  return items.filter((item) => {
    const secs = parseDurationSeconds(item.duration);
    if (secs !== null && (secs <= 3 || secs > 65)) return false;
    if (longTitlePattern.test(item.title)) return false;
    return true;
  });
}

export default function ShortsSection() {
  const player = usePlayer();
  const [activeTab, setActiveTab] = useState(0);
  const [shorts, setShorts] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(false);
  const [autoNext, setAutoNext] = useState(true);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const feedRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const advancingRef = useRef(false);

  useEffect(() => {
    window.__GRB_VIDEO_MODE__ = true;
    if (player.isPlaying) {
      player.togglePlayPause();
    }
  }, []);

  const loadShorts = async (tabIdx: number, append = false) => {
    if (!append) setLoading(true);
    try {
      const baseQuery = SHORTS_TABS[tabIdx]?.query ?? SHORTS_TABS[0].query;
      const suffixes = ['', ' trending reel', ' viral short', ' new status'];
      const pickSuffix = append
        ? suffixes[Math.floor(Math.random() * (suffixes.length - 1)) + 1]
        : '';

      const raw = await searchVideos(`${baseQuery}${pickSuffix}`);
      let genuine = filterGenuineShorts(raw);

      if (genuine.length < 4) {
        const extraRaw = await searchVideos(`${baseQuery} youtube shorts 30 sec`);
        const extraGenuine = filterGenuineShorts(extraRaw);
        const seen = new Set(genuine.map((v) => v.id));
        genuine = [...genuine, ...extraGenuine.filter((v) => !seen.has(v.id))];
      }

      setShorts((prev) => {
        if (!append) return genuine;
        const existing = new Set(prev.map((i) => i.id));
        return [...prev, ...genuine.filter((i) => !existing.has(i.id))];
      });

      if (!append) {
        setActiveIndex(0);
        if (feedRef.current) feedRef.current.scrollTop = 0;
      }
    } catch {
      // keep existing items on transient failure
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadShorts(activeTab, false);
  }, [activeTab]);

  const scrollToNextShort = useCallback(() => {
    const el = feedRef.current;
    if (!el || el.clientHeight === 0 || advancingRef.current) return;
    const nextIdx = activeIndex + 1;
    if (nextIdx >= shorts.length) return;

    advancingRef.current = true;
    el.scrollTo({
      top: nextIdx * el.clientHeight,
      behavior: 'smooth',
    });
    setActiveIndex(nextIdx);
    if (nextIdx >= shorts.length - 3 && !loading) {
      void loadShorts(activeTab, true);
    }
    setTimeout(() => {
      advancingRef.current = false;
    }, 900);
  }, [activeIndex, shorts.length, loading, activeTab]);

  useEffect(() => {
    if (!autoNext || shorts.length === 0) return;

    const currentItem = shorts[activeIndex];
    if (!currentItem) return;

    const onMessage = (event: MessageEvent) => {
      if (typeof event.data !== 'string') return;
      if (!event.origin.includes('youtube')) return;
      try {
        const parsed = JSON.parse(event.data);
        if (
          (parsed?.event === 'onStateChange' && parsed?.info === 0) ||
          parsed?.info?.playerState === 0
        ) {
          scrollToNextShort();
        }
      } catch {
        // ignore non-JSON messages
      }
    };

    window.addEventListener('message', onMessage);

    const handshakeTimer = setInterval(() => {
      const win = iframeRef.current?.contentWindow;
      if (win) {
        win.postMessage(JSON.stringify({ event: 'listening', id: activeIndex }), '*');
        win.postMessage(
          JSON.stringify({ event: 'command', func: 'addEventListener', args: ['onStateChange'] }),
          '*'
        );
      }
    }, 1000);

    const parsedSecs = parseDurationSeconds(currentItem.duration);
    const fallbackMs = parsedSecs && parsedSecs > 3 ? (parsedSecs + 1.5) * 1000 : 32000;
    const backupTimer = setTimeout(() => {
      scrollToNextShort();
    }, fallbackMs);

    return () => {
      window.removeEventListener('message', onMessage);
      clearInterval(handshakeTimer);
      clearTimeout(backupTimer);
    };
  }, [activeIndex, autoNext, shorts, scrollToNextShort]);

  const handleScroll = () => {
    const el = feedRef.current;
    if (!el || el.clientHeight === 0) return;
    const nextIndex = Math.round(el.scrollTop / el.clientHeight);
    if (nextIndex !== activeIndex && nextIndex >= 0 && nextIndex < shorts.length) {
      setActiveIndex(nextIndex);
      if (nextIndex >= shorts.length - 3 && !loading) {
        void loadShorts(activeTab, true);
      }
    }
  };

  const toggleLike = (id: string) => {
    setLikedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const shareShort = (item: FeedItem) => {
    const url = `https://youtube.com/shorts/${item.id}`;
    if (navigator.share) {
      navigator.share({ title: item.title, url }).catch(() => {});
    }
  };

  return (
    <div className="relative flex h-full w-full flex-col bg-black">
      <div className="no-scrollbar absolute inset-x-0 top-0 z-30 flex items-center gap-1.5 overflow-x-auto bg-gradient-to-b from-black/85 via-black/45 to-transparent px-3 py-2.5">
        <span className="flex shrink-0 items-center gap-1 rounded-full bg-red-600 px-2.5 py-1 text-[10px] font-black text-white">
          <Zap className="h-3 w-3 fill-white" /> SHORTS
        </span>
        {SHORTS_TABS.map((tab, idx) => (
          <button
            key={tab.label}
            type="button"
            onClick={() => setActiveTab(idx)}
            className={`whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-bold transition active:scale-95 ${
              activeTab === idx
                ? 'bg-white text-black'
                : 'bg-black/60 text-zinc-200 backdrop-blur-sm hover:bg-black/80'
            }`}
          >
            {tab.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => void loadShorts(activeTab, false)}
          aria-label="Refresh Shorts"
          className="ml-auto shrink-0 rounded-full bg-black/60 p-1.5 text-cyan-300 backdrop-blur-sm active:scale-95"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {loading && shorts.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 text-xs text-zinc-300">
          <Loader2 className="h-7 w-7 animate-spin text-red-500" />
          <p>असली Shorts लोड हो रहे हैं...</p>
        </div>
      ) : shorts.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center text-xs text-zinc-300">
          <p>अभी कोई छोटा Short वीडियो नहीं मिला।</p>
          <button
            type="button"
            onClick={() => void loadShorts(activeTab, false)}
            className="rounded-full bg-red-600 px-4 py-1.5 text-xs font-bold text-white active:scale-95"
          >
            दोबारा लोड करें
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
            const isNearby = Math.abs(idx - activeIndex) <= 1;
            const liked = Boolean(likedIds[item.id]);

            return (
              <div
                key={`${item.id}-${idx}`}
                className="relative flex h-full w-full shrink-0 snap-start items-center justify-center overflow-hidden bg-black"
              >
                {isCurrent && isNearby ? (
                  <iframe
                    ref={iframeRef}
                    key={`${item.id}-${muted ? 'm' : 'u'}-${autoNext ? 'a' : 'l'}`}
                    src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(
                      item.id
                    )}?autoplay=1&enablejsapi=1&playsinline=1&rel=0&modestbranding=1&controls=0&iv_load_policy=3${
                      autoNext ? '&loop=0' : `&loop=1&playlist=${encodeURIComponent(item.id)}`
                    }${muted ? '&mute=1' : ''}`}
                    title={item.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                    allowFullScreen
                    className="h-full w-full scale-[1.15] border-0 bg-black object-cover"
                  />
                ) : (
                  <img
                    src={`https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`}
                    alt={item.title}
                    className="h-full w-full object-cover opacity-80"
                  />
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
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-extrabold text-cyan-300">@{item.channel}</p>
                    {item.duration && (
                      <span className="rounded bg-white/15 px-1.5 py-0.5 text-[9px] font-bold text-zinc-200">
                        {item.duration}
                      </span>
                    )}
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
