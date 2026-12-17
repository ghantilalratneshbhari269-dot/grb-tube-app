import { useEffect, useRef, useState, type TouchEvent } from 'react';
import { Loader2, RefreshCw, RotateCw, Tv, Music, X } from 'lucide-react';
import UpNextPanel from '@/components/UpNextPanel';
import VideoCard from '@/components/VideoCard';
import {
  FEED_CATEGORIES,
  DEFAULT_FEED_QUERY,
  BHOJPURI_FRESH_MIXES,
  HINDI_FRESH_MIXES,
  isHindiQuery,
  pickNextFreshQuery,
} from '@/data/feed';
import { useVideoFeed } from '@/hooks/useVideoFeed';
import { usePlayer } from '@/context/playerContext';
import type { SearchSort } from '@/lib/youtube';

interface TubeSectionProps {
  query: string;
  sort: SearchSort;
  onSelectQuery: (query: string) => void;
}

const PULL_THRESHOLD = 72;

export default function TubeSection({
  query,
  sort,
  onSelectQuery,
}: TubeSectionProps) {
  const { items, source, retry, hasMore, loadingMore, loadMore, appendRelatedFor } = useVideoFeed(query, sort);
  const player = usePlayer();
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const videoEndedLockRef = useRef<string | null>(null);

  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [inlineAudioOnly, setInlineAudioOnly] = useState(false);
  const inlineAudioRef = useRef(inlineAudioOnly);
  const playNextRef = useRef(player.playNext);
  const trackIdRef = useRef(player.track?.id ?? null);

  useEffect(() => {
    inlineAudioRef.current = inlineAudioOnly;
    window.__GRB_VIDEO_MODE__ = Boolean(player.track && !inlineAudioOnly && !document.hidden);
  }, [inlineAudioOnly, player.track]);

  useEffect(() => {
    playNextRef.current = player.playNext;
  }, [player.playNext]);

  useEffect(() => {
    const newId = player.track?.id ?? null;
    trackIdRef.current = newId;
    videoEndedLockRef.current = null;

    if (!newId) {
      window.__GRB_VIDEO_MODE__ = false;
      return;
    }

    // FIX: अगर स्क्रीन बंद है या यूज़र पहले से ऑडियो मोड में है, तो अगला गाना आने पर वीडियो वापस मत खोलो
    if (document.hidden || inlineAudioRef.current) {
      setInlineAudioOnly(true);
      window.__GRB_VIDEO_MODE__ = false;
    } else {
      window.__GRB_VIDEO_MODE__ = true;
    }
  }, [player.track?.id]);

  // YouTube iframe से जुड़ने और कमांड भेजने के लिए
  const registerYtHandshake = () => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*');
      win.postMessage(
        JSON.stringify({ event: 'command', func: 'addEventListener', args: ['onStateChange'], id: 1, channel: 'widget' }),
        '*'
      );
    } catch {}
  };

  const sendYtCommand = (func: string, args: unknown[] = []) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(JSON.stringify({ event: 'command', func, args, id: 1, channel: 'widget' }), '*');
    } catch {}
  };

  // FIX: वीडियो मोड में गाना खत्म (state 0) होने पर ऑटो-नेक्स्ट चलाना
  useEffect(() => {
    if (inlineAudioOnly || !player.track?.id) return;

    const onMessage = (event: MessageEvent) => {
      if (typeof event.data !== 'string') return;
      try {
        const parsed = JSON.parse(event.data);
        if (parsed.event === 'infoDelivery' && parsed.info) {
          const st = parsed.info.playerState;
          const dur = parsed.info.duration;
          const cur = parsed.info.currentTime;
          const currentId = trackIdRef.current;

          if (
            currentId &&
            videoEndedLockRef.current !== currentId &&
            (st === 0 || (typeof dur === 'number' && dur > 5 && typeof cur === 'number' && cur >= dur - 0.8))
          ) {
            videoEndedLockRef.current = currentId;
            playNextRef.current();
          }
        }
      } catch {}
    };

    window.addEventListener('message', onMessage);
    const poll = window.setInterval(registerYtHandshake, 800);
    return () => {
      window.removeEventListener('message', onMessage);
      window.clearInterval(poll);
    };
  }, [inlineAudioOnly, player.track?.id]);

  // FIX: पावर लॉक होने या ऊपर नोटिफिकेशन से Pause/Play होने पर अंदर वाले वीडियो को भी रोकना/चलाना
  useEffect(() => {
    const switchToAudioOnLock = () => {
      sendYtCommand('pauseVideo');
      setInlineAudioOnly(true);
      window.__GRB_VIDEO_MODE__ = false;
      window.dispatchEvent(new Event('grb-force-audio'));
    };

    const handleVisibility = () => {
      if (document.hidden) {
        switchToAudioOnLock();
      }
    };

    const onVideoPause = () => sendYtCommand('pauseVideo');
    const onVideoPlay = () => {
      if (!inlineAudioRef.current && !document.hidden) {
        sendYtCommand('playVideo');
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('grb-power-lock', switchToAudioOnLock);
    window.addEventListener('grb-video-pause', onVideoPause);
    window.addEventListener('grb-video-play', onVideoPlay);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('grb-power-lock', switchToAudioOnLock);
      window.removeEventListener('grb-video-pause', onVideoPause);
      window.removeEventListener('grb-video-play', onVideoPlay);
    };
  }, []);

  const isBhojpuriMix = query === DEFAULT_FEED_QUERY || BHOJPURI_FRESH_MIXES.includes(query);
  const isHindiMix = HINDI_FRESH_MIXES.includes(query);
  const isMixFeed = isBhojpuriMix || isHindiMix;

  useEffect(() => {
    if (source !== 'loading') {
      setRefreshing(false);
    }
  }, [source, query]);

  useEffect(() => {
    const target = loadMoreRef.current;
    if (!target || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) loadMore();
      },
      { rootMargin: '800px 0px' }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, loadMore, items.length]);

  const triggerFreshRefresh = () => {
    setRefreshing(true);
    if (isMixFeed) {
      const nextQuery = pickNextFreshQuery(query);
      onSelectQuery(nextQuery);
    } else if (isHindiQuery(query)) {
      onSelectQuery(pickNextFreshQuery('Bollywood New Songs 2026'));
    } else {
      retry();
    }
  };

  const isAtScrollTop = () => {
    const parentMain = containerRef.current?.closest('main');
    if (parentMain) return parentMain.scrollTop <= 2;
    return window.scrollY <= 2;
  };

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (!isAtScrollTop() || refreshing) {
      touchStartYRef.current = null;
      return;
    }
    touchStartYRef.current = event.touches[0]?.clientY ?? null;
  };

  const handleTouchMove = (event: TouchEvent<HTMLDivElement>) => {
    if (touchStartYRef.current === null || refreshing) return;
    if (!isAtScrollTop()) {
      touchStartYRef.current = null;
      setPullDistance(0);
      return;
    }
    const currentY = event.touches[0]?.clientY ?? touchStartYRef.current;
    const delta = currentY - touchStartYRef.current;
    if (delta > 0) {
      setPullDistance(Math.min(delta * 0.55, 110));
    } else {
      setPullDistance(0);
    }
  };

  const handleTouchEnd = () => {
    if (pullDistance >= PULL_THRESHOLD && !refreshing) {
      triggerFreshRefresh();
    }
    touchStartYRef.current = null;
    setPullDistance(0);
  };

  const handlePlaySong = (picked: (typeof items)[number]) => {
    setInlineAudioOnly(false);
    window.__GRB_VIDEO_MODE__ = true;
    player.play(picked, items);
    void appendRelatedFor(picked);
  };

  return (
    <div
      ref={containerRef}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {(pullDistance > 8 || refreshing) && (
        <div
          style={{ height: refreshing ? 44 : Math.max(28, pullDistance) }}
          className="flex items-center justify-center gap-2 overflow-hidden bg-[#111] text-[11px] font-semibold text-cyan-300 transition-all"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing || pullDistance >= PULL_THRESHOLD ? 'animate-spin' : ''}`} />
          <span>
            {refreshing
              ? isHindiQuery(query)
                ? 'नए हिंदी गाने लोड हो रहे हैं...'
                : 'नए भोजपुरी गाने लोड हो रहे हैं...'
              : pullDistance >= PULL_THRESHOLD
              ? 'छोड़ें — नए गाने लाने के लिए'
              : 'नए गाने लाने के लिए नीचे खींचें'}
          </span>
        </div>
      )}

      {player.track && (
        <div className="sticky top-0 z-40 border-b border-[#222] bg-black shadow-2xl">
          <div className="relative aspect-video w-full bg-black">
            {!inlineAudioOnly ? (
              <iframe
                ref={iframeRef}
                onLoad={registerYtHandshake}
                key={player.track.id}
                src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(player.track.id)}?autoplay=1&playsinline=1&rel=0&modestbranding=1&controls=1&enablejsapi=1`}
                title={player.track.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
                className="h-full w-full border-0 bg-black"
              />
            ) : (
              <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-black">
                <img
                  src={player.track.thumbnail || `https://i.ytimg.com/vi/${player.track.id}/hqdefault.jpg`}
                  alt={player.track.title}
                  className="h-full w-full object-cover opacity-55"
                />
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/50 px-4 text-center">
                  <span className="rounded-full bg-cyan-400 px-3 py-1 text-[11px] font-black text-black">
                    🎵 बैकग्राउंड ऑडियो चालू है
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setInlineAudioOnly(false);
                      window.__GRB_VIDEO_MODE__ = true;
                      window.dispatchEvent(new Event('grb-pause-audio-only'));
                    }}
                    className="rounded-full bg-red-600 px-3.5 py-1 text-[11px] font-bold text-white active:scale-95"
                  >
                    वीडियो वापस चलाएँ
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 bg-[#0d0d0d] px-2.5 py-1.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-bold text-white">{player.track.title}</p>
              <p className="truncate text-[10px] text-zinc-400">{player.track.channel}</p>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setInlineAudioOnly(false);
                  window.__GRB_VIDEO_MODE__ = true;
                  window.dispatchEvent(new Event('grb-pause-audio-only'));
                }}
                className={`flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-bold ${
                  !inlineAudioOnly ? 'bg-red-600 text-white' : 'bg-[#1c1c1c] text-zinc-300'
                }`}
              >
                <Tv className="h-3 w-3" /> वीडियो
              </button>
              <button
                type="button"
                onClick={() => {
                  sendYtCommand('pauseVideo');
                  setInlineAudioOnly(true);
                  window.__GRB_VIDEO_MODE__ = false;
                  window.dispatchEvent(new Event('grb-force-audio'));
                }}
                className={`flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-bold ${
                  inlineAudioOnly ? 'bg-cyan-400 text-black' : 'bg-[#1c1c1c] text-zinc-300'
                }`}
              >
                <Music className="h-3 w-3" /> ऑडियो
              </button>
              <button
                type="button"
                onClick={player.close}
                aria-label="Close video"
                className="rounded-full bg-[#1c1c1c] p-1.5 text-zinc-300 hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="no-scrollbar sticky top-0 z-30 flex items-center gap-2 overflow-x-auto bg-[#080808] px-3 py-2.5">
        <button
          type="button"
          onClick={triggerFreshRefresh}
          disabled={refreshing || source === 'loading'}
          className="flex shrink-0 items-center gap-1 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-1.5 text-xs font-bold text-cyan-300 transition hover:bg-cyan-500/25 active:scale-95 disabled:opacity-50"
        >
          <RefreshCw className={`h-3 w-3 ${refreshing || source === 'loading' ? 'animate-spin' : ''}`} />
          <span>{isHindiQuery(query) ? 'नए हिंदी' : 'नए गाने'}</span>
        </button>

        {FEED_CATEGORIES.map((category) => {
          const isActive =
            category.label === 'सभी भोजपुरी'
              ? isBhojpuriMix
              : category.label === 'हिंदी हिट्स'
              ? isHindiMix && query !== 'Bollywood Romantic Songs 2026' && query !== 'Hindi DJ Remix Party Songs 2026'
              : category.query === query;
          return (
            <button
              key={category.label}
              type="button"
              onClick={() => {
                if (category.label === 'सभी भोजपुरी') {
                  onSelectQuery(pickNextFreshQuery(DEFAULT_FEED_QUERY));
                } else if (category.label === 'हिंदी हिट्स') {
                  onSelectQuery(pickNextFreshQuery('Bollywood New Songs 2026'));
                } else {
                  onSelectQuery(category.query);
                }
              }}
              aria-pressed={isActive}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs transition active:scale-95 ${
                isActive ? 'bg-white font-bold text-black' : 'bg-[#222] text-zinc-300 hover:bg-[#2c2c2c]'
              }`}
            >
              {category.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-4 px-2 pb-4 pt-1">
        {player.track && (
          <UpNextPanel
            nowPlaying={player.track}
            upNext={player.upNext}
            queueLoading={player.queueLoading}
            onPlay={handlePlaySong}
          />
        )}
        {source === 'loading' && (
          <div className="flex flex-col items-center gap-2 py-12 text-xs text-zinc-400">
            <Loader2 className="h-6 w-6 animate-spin text-red-500" />
            <p>{isHindiQuery(query) ? 'ताज़ा हिंदी गाने लोड हो रहे हैं...' : 'ताज़ा भोजपुरी गाने लोड हो रहे हैं...'}</p>
          </div>
        )}

        {source === 'curated' && (
          <button
            type="button"
            onClick={triggerFreshRefresh}
            className="mx-auto flex items-center gap-1.5 rounded-full border border-[#2a2a2a] bg-[#141414] px-3.5 py-1.5 text-[11px] font-semibold text-cyan-300 transition hover:bg-[#1a1a1a] active:scale-95"
          >
            <RotateCw className="h-3.5 w-3.5" />
            लाइव नए गाने देखें
          </button>
        )}

        {source !== 'loading' &&
          items.map((item) => (
            <VideoCard key={item.id} item={item} onPlay={handlePlaySong} />
          ))}

        {source !== 'loading' && hasMore && (
          <div ref={loadMoreRef} className="flex min-h-16 flex-col items-center justify-center gap-2 py-2 text-[11px] text-zinc-400">
            {loadingMore ? (
              <span className="flex items-center gap-1.5 text-cyan-300">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> और नए गाने लोड हो रहे हैं...
              </span>
            ) : (
              <button
                type="button"
                onClick={loadMore}
                className="rounded-full border border-[#2d2d2d] bg-[#161616] px-4 py-1.5 text-[11px] font-semibold text-zinc-200 transition hover:border-cyan-400/50 active:scale-95"
              >
                और नए गाने लोड करें
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
