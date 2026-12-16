import { useEffect, useRef, useState } from 'react';
import { Heart, Loader2, RefreshCw, Share2, Volume2, VolumeX, Zap } from 'lucide-react';
import { searchVideos, type FeedItem } from '@/lib/youtube';
import { usePlayer } from '@/context/playerContext';

const SHORTS_TABS = [
  { label: 'भोजपुरी शॉर्ट्स', query: 'Bhojpuri new song shorts 2026 #shorts' },
  { label: 'हिंदी शॉर्ट्स', query: 'Hindi Bollywood trending song shorts 2026 #shorts' },
  { label: 'डांस & DJ', query: 'Bhojpuri Hindi DJ dance viral shorts 2026 #shorts' },
  { label: 'कॉमेडी & शायरी', query: 'Bhojpuri Hindi comedy shayari status shorts 2026 #shorts' },
];

export default function ShortsSection() {
  const player = usePlayer();
  const [activeTab, setActiveTab] = useState(0);
  const [shorts, setShorts] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(false);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const feedRef = useRef<HTMLDivElement | null>(null);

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
      const suffix = append ? ` part ${Math.floor(Math.random() * 20) + 2}` : '';
      const results = await searchVideos(`${baseQuery}${suffix}`);
      setShorts((prev) => {
        if (!append) return results;
        const existing = new Set(prev.map((i) => i.id));
        return [...prev, ...results.filter((i) => !existing.has(i.id))];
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
          <p>GRB Shorts लोड हो रहे हैं...</p>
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
                    key={`${item.id}-${muted ? 'm' : 'u'}`}
                    src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(
                      item.id
                    )}?autoplay=1&loop=1&playlist=${encodeURIComponent(
                      item.id
                    )}&playsinline=1&rel=0&modestbranding=1&controls=1${muted ? '&mute=1' : ''}`}
                    title={item.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                    allowFullScreen
                    className="h-full w-full border-0 bg-black"
                  />
                ) : (
                  <img
                    src={`https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`}
                    alt={item.title}
                    className="h-full w-full object-cover opacity-80"
                  />
                )}

                <div className="absolute bottom-24 right-3 z-20 flex flex-col items-center gap-4">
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
                  <p className="text-xs font-extrabold text-cyan-300">@{item.channel}</p>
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
