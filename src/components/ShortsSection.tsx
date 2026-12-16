import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronsDown, Heart, Loader2, RefreshCw, Share2, Volume2, VolumeX, Zap } from 'lucide-react';
import { fetchStreamLinks, searchVideos, type FeedItem } from '@/lib/youtube';
import { usePlayer } from '@/context/playerContext';

const SHORTS_TABS = [
  { label: 'भोजपुरी शॉर्ट्स', query: 'Bhojpuri shorts video 2026 #shorts' },
  { label: 'हिंदी शॉर्ट्स', query: 'Hindi Bollywood shorts 2026 #shorts' },
  { label: 'डांस & DJ', query: 'Bhojpuri Hindi dance reel #shorts' },
  { label: 'कॉमेडी & शायरी', query: 'Hindi Bhojpuri comedy shayari #shorts' },
];

// Keep only genuine short-form videos (4s to 65s) and exclude full songs/movies/fallback long tracks
function filterGenuineShorts(items: FeedItem[]): FeedItem[] {
  const longTitlePattern =
    /(full video|full song|mashup|jukebox|non[\s-]?stop|audio song|lyrical video|full movie|episode)/i;

  return items.filter((item) => {
    const dur = typeof item.duration === 'number' ? item.duration : 0;
    // Must have a valid short duration between 4 and 65 seconds
    if (dur < 4 || dur > 65) return false;
    if (longTitlePattern.test(item.title)) return false;
    return true;
  });
}

function formatSeconds(sec?: number): string {
  if (!sec || sec <= 0) return '';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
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
  const [streamMap, setStreamMap] = useState<Record<string, string | 'embed'>>({});

  const feedRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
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

      const raw = await searchVideos(`${baseQuery}${pickSuffix}`, 'relevance');
      let genuine = filterGenuineShorts(raw);

      if (genuine.length < 5) {
        const extra = await searchVideos(`${baseQuery} youtube shorts`, 'date');
        const extraGenuine = filterGenuineShorts(extra);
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
      // keep existing list
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadShorts(activeTab, false);
  }, [activeTab]);

  // Resolve direct MP4 stream for current & next short so they play natively without "Video unavailable"
  useEffect(() => {
    const targets = [shorts[activeIndex], shorts[activeIndex + 1]].filter(Boolean);
    for (const item of targets) {
      if (!item || streamMap[item.id]) continue;
      void fetchStreamLinks(item.id).then((links) => {
        setStreamMap((prev) => ({
          ...prev,
          [item.id]: links.videoUrl ? links.videoUrl : 'embed',
        }));
      });
    }
  }, [activeIndex, shorts, streamMap]);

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

  // Fallback duration timer when using iframe embed
  useEffect(() => {
    if (!autoNext || shorts.length === 0) return;
    const currentItem = shorts[activeIndex];
    if (!currentItem) return;

    const resolved = streamMap[currentItem.id];
    // Native <video> handles its own exact onEnded event
    if (resolved && resolved !== 'embed') return;

    const durSec = currentItem.duration && currentItem.duration > 3 ? currentItem.duration : 30;
    const timer = setTimeout(() => {
      scrollToNextShort();
    }, (durSec + 2) * 1000);

    return () => clearTimeout(timer);
  }, [activeIndex, autoNext, shorts, streamMap, scrollToNextShort]);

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

  const togglePlayPauseVideo = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      void vid.play();
    } else {
      vid.pause();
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
          <p>सर्वर जाग रहा है — एक बार रिफ्रेश दबाएँ।</p>
          <button
            type="button"
            onClick={() => void loadShorts(activeTab, false)}
            className="rounded-full bg-red-600 px-4 py-1.5 text-xs font-bold text-white active:scale-95"
          >
            Shorts लोड करें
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
            const liked = Boolean(likedIds[item.id]);
            const source = streamMap[item.id];
            const isDirectMp4 = Boolean(source && source !== 'embed');

            return (
              <div
                key={`${item.id}-${idx}`}
                className="relative flex h-full w-full shrink-0 snap-start items-center justify-center overflow-hidden bg-black"
              >
                {isCurrent && isDirectMp4 ? (
                  <video
                    ref={videoRef}
                    key={`${item.id}-mp4`}
                    src={source}
                    poster={item.thumbnail}
                    autoPlay
                    playsInline
                    muted={muted}
                    loop={!autoNext}
                    onClick={togglePlayPauseVideo}
                    onEnded={() => {
                      if (autoNext) scrollToNextShort();
                    }}
                    onError={() => {
                      setStreamMap((prev) => ({ ...prev, [item.id]: 'embed' }));
                    }}
                    className="h-full w-full bg-black object-cover"
                  />
                ) : isCurrent && source === 'embed' ? (
                  <iframe
                    key={`${item.id}-embed-${muted ? 'm' : 'u'}`}
                    src={`https://www.youtube.com/embed/${encodeURIComponent(
                      item.id
                    )}?autoplay=1&playsinline=1&rel=0&modestbranding=1&controls=1${
                      autoNext ? '' : `&loop=1&playlist=${encodeURIComponent(item.id)}`
                    }${muted ? '&mute=1' : ''}`}
                    title={item.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                    allowFullScreen
                    className="h-full w-full border-0 bg-black"
                  />
                ) : (
                  <div className="relative h-full w-full">
                    <img
                      src={item.thumbnail}
                      alt={item.title}
                      className="h-full w-full object-cover opacity-85"
                    />
                    {isCurrent && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/35">
                        <Loader2 className="h-8 w-8 animate-spin text-cyan-300" />
                      </div>
                    )}
                  </div>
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
                    {item.duration ? (
                      <span className="rounded bg-white/15 px-1.5 py-0.5 text-[9px] font-bold text-zinc-200">
                        {formatSeconds(item.duration)}
                      </span>
                    ) : null}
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

