import { useEffect, useRef, useState, type PointerEvent, type TouchEvent } from 'react';
import { Loader2, RefreshCw, RotateCw, Tv, Music, X, ChevronDown } from 'lucide-react';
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
const SWIPE_DOWN_MINIMIZE_PX = 40;
const ALL_MIX_QUERIES = [
  'Trending India videos 2026',
  'New Bhojpuri Hindi songs 2026',
  'Cricket highlights India comedy vlog 2026',
  'Viral shorts comedy sports India 2026',
];

function pickAllMixQuery(current: string): string {
  const others = ALL_MIX_QUERIES.filter((q) => q !== current);
  return others[Math.floor(Math.random() * others.length)] || ALL_MIX_QUERIES[0];
}

export default function TubeSection({
  query,
  sort,
  onSelectQuery,
}: TubeSectionProps) {
  const { items, source, retry, hasMore, loadingMore, loadMore } = useVideoFeed(query, sort);
  const player = usePlayer();
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const swipeStartYRef = useRef<number | null>(null);
  const videoEndedLockRef = useRef<string | null>(null);
  const lastTimeRef = useRef<number>(0);
  const lastDurRef = useRef<number>(0);

  const [pullDistance, setPullDistance] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [inlineAudioOnly, setInlineAudioOnly] = useState(false);
  const [allTabActive, setAllTabActive] = useState(query === DEFAULT_FEED_QUERY);
  const [watchOpen, setWatchOpen] = useState(false);

  const inlineAudioRef = useRef(inlineAudioOnly);
  const playNextRef = useRef(player.playNext);
  const trackIdRef = useRef(player.track?.id ?? null);
  const watchOpenRef = useRef(watchOpen);

  useEffect(() => {
    inlineAudioRef.current = inlineAudioOnly;
    window.__GRB_VIDEO_MODE__ = Boolean(player.track && !inlineAudioOnly && !document.hidden);
  }, [inlineAudioOnly, player.track]);

  useEffect(() => {
    playNextRef.current = player.playNext;
  }, [player.playNext]);

  useEffect(() => {
    watchOpenRef.current = watchOpen;
  }, [watchOpen]);

  // ग्लोबल मिनी-प्लेयर इवेंट
  useEffect(() => {
    const onForceMinimize = () => {
      if (watchOpenRef.current) {
        setWatchOpen(false);
        setDragOffset(0);
      }
    };
    window.addEventListener('grb-minimize-player', onForceMinimize);
    return () => {
      window.removeEventListener('grb-minimize-player', onForceMinimize);
    };
  }, []);

  // पक्का Android बैक बटन सपोर्ट (Capacitor + Hardware Back + Browser popstate)
  useEffect(() => {
    const minimizeIfOpen = (e?: Event) => {
      if (watchOpenRef.current) {
        if (e && typeof e.preventDefault === 'function') e.preventDefault();
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        setWatchOpen(false);
        setDragOffset(0);
        return true;
      }
      return false;
    };

    if (watchOpen) {
      window.history.pushState({ grbWatch: true }, '');
    }

    const onPopState = () => {
      minimizeIfOpen();
    };
    const onHardwareBack = (e: Event) => {
      minimizeIfOpen(e);
    };

    window.addEventListener('popstate', onPopState);
    document.addEventListener('backbutton', onHardwareBack, true);

    let capHandle: { remove?: () => void } | null = null;
    try {
      const cap = (window as unknown as {
        Capacitor?: {
          Plugins?: {
            App?: {
              addListener?: (
                name: string,
                cb: () => void
              ) => Promise<{ remove: () => void }> | { remove: () => void };
            };
          };
        };
      }).Capacitor;
      const appPlugin = cap?.Plugins?.App;
      if (appPlugin?.addListener) {
        const res = appPlugin.addListener('backButton', () => {
          if (watchOpenRef.current) {
            setWatchOpen(false);
            setDragOffset(0);
          }
        });
        if (res && typeof (res as Promise<{ remove: () => void }>).then === 'function') {
          void (res as Promise<{ remove: () => void }>).then((h) => {
            capHandle = h;
          });
        } else {
          capHandle = res as { remove: () => void };
        }
      }
    } catch {}

    return () => {
      window.removeEventListener('popstate', onPopState);
      document.removeEventListener('backbutton', onHardwareBack, true);
      try {
        capHandle?.remove?.();
      } catch {}
    };
  }, [watchOpen]);

  useEffect(() => {
    const newId = player.track?.id ?? null;
    trackIdRef.current = newId;
    videoEndedLockRef.current = null;
    lastTimeRef.current = 0;
    lastDurRef.current = 0;

    if (!newId) {
      window.__GRB_VIDEO_MODE__ = false;
      setWatchOpen(false);
      setDragOffset(0);
      return;
    }

    setWatchOpen(true);
    setDragOffset(0);
    if (document.hidden || inlineAudioRef.current) {
      setInlineAudioOnly(true);
      window.__GRB_VIDEO_MODE__ = false;
    } else {
      window.__GRB_VIDEO_MODE__ = true;
    }
  }, [player.track?.id]);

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

          if (typeof dur === 'number' && Number.isFinite(dur) && dur > 1) {
            lastDurRef.current = dur;
          }
          if (typeof cur === 'number' && Number.isFinite(cur) && cur >= 0) {
            lastTimeRef.current = cur;
            if (
              lastDurRef.current > 1 &&
              'mediaSession' in navigator &&
              typeof navigator.mediaSession.setPositionState === 'function'
            ) {
              try {
                navigator.mediaSession.setPositionState({
                  duration: lastDurRef.current,
                  playbackRate: 1,
                  position: Math.min(cur, lastDurRef.current),
                });
              } catch {}
            }
          }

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

  useEffect(() => {
    const switchToAudioOnLock = () => {
      sendYtCommand('pauseVideo');
      setInlineAudioOnly(true);
      window.__GRB_VIDEO_MODE__ = false;
      window.dispatchEvent(new Event('grb-force-audio'));
    };

    const switchToVideoAuto = () => {
      if (!trackIdRef.current) return;
      setInlineAudioOnly(false);
      window.__GRB_VIDEO_MODE__ = true;
      window.dispatchEvent(new Event('grb-pause-audio-only'));
      window.setTimeout(() => {
        sendYtCommand('playVideo');
      }, 250);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        switchToAudioOnLock();
      } else {
        switchToVideoAuto();
      }
    };

    const onVideoPause = () => sendYtCommand('pauseVideo');
    const onVideoPlay = () => {
      if (!inlineAudioRef.current && !document.hidden) {
        sendYtCommand('playVideo');
      }
    };

    const onVideoSeekTo = (e: Event) => {
      const target = (e as CustomEvent<{ time?: number }>).detail?.time;
      if (typeof target === 'number' && Number.isFinite(target) && target >= 0) {
        lastTimeRef.current = target;
        sendYtCommand('seekTo', [target, true]);
      }
    };

    const onVideoSeekBy = (e: Event) => {
      const delta = (e as CustomEvent<{ seconds?: number }>).detail?.seconds;
      if (typeof delta === 'number' && Number.isFinite(delta)) {
        const next = Math.max(0, lastTimeRef.current + delta);
        const clamped = lastDurRef.current > 1 ? Math.min(lastDurRef.current, next) : next;
        lastTimeRef.current = clamped;
        sendYtCommand('seekTo', [clamped, true]);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('grb-power-lock', switchToAudioOnLock);
    window.addEventListener('grb-switch-to-video', switchToVideoAuto);
    window.addEventListener('grb-video-pause', onVideoPause);
    window.addEventListener('grb-video-play', onVideoPlay);
    window.addEventListener('grb-video-seek-to', onVideoSeekTo);
    window.addEventListener('grb-video-seek-by', onVideoSeekBy);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('grb-power-lock', switchToAudioOnLock);
      window.removeEventListener('grb-switch-to-video', switchToVideoAuto);
      window.removeEventListener('grb-video-pause', onVideoPause);
      window.removeEventListener('grb-video-play', onVideoPlay);
      window.removeEventListener('grb-video-seek-to', onVideoSeekTo);
      window.removeEventListener('grb-video-seek-by', onVideoSeekBy);
    };
  }, []);

  const isBhojpuriMix = BHOJPURI_FRESH_MIXES.includes(query);
  const isHindiMix = HINDI_FRESH_MIXES.includes(query);
  const isMixFeed = isBhojpuriMix || isHindiMix || allTabActive;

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
    if (allTabActive) {
      onSelectQuery(pickAllMixQuery(query));
    } else if (isMixFeed) {
      onSelectQuery(pickNextFreshQuery(query));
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
    if (!isAtScrollTop() || refreshing || watchOpen) {
      touchStartYRef.current = null;
      return;
    }
    touchStartYRef.current = event.touches[0]?.clientY ?? null;
  };

  const handleTouchMove = (event: TouchEvent<HTMLDivElement>) => {
    if (touchStartYRef.current === null || refreshing || watchOpen) return;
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

  // Pointer Events (Android WebView पर 100% सही Swipe Down)
  const handlePlayerPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    swipeStartYRef.current = event.clientY;
    setDragOffset(0);
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handlePlayerPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (swipeStartYRef.current === null) return;
    const delta = event.clientY - swipeStartYRef.current;
    if (delta > 0) {
      setDragOffset(Math.min(delta, 260));
    } else {
      setDragOffset(0);
    }
  };

  const handlePlayerPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (swipeStartYRef.current === null) return;
    const delta = event.clientY - swipeStartYRef.current;
    swipeStartYRef.current = null;
    if (delta >= SWIPE_DOWN_MINIMIZE_PX || dragOffset >= SWIPE_DOWN_MINIMIZE_PX) {
      setWatchOpen(false);
    }
    setDragOffset(0);
  };

  const handlePlaySong = (picked: (typeof items)[number]) => {
    setInlineAudioOnly(false);
    setWatchOpen(true);
    setDragOffset(0);
    window.__GRB_VIDEO_MODE__ = true;
    const restOfFeed = items.filter((v) => v.id !== picked.id);
    player.play(picked, [picked, ...restOfFeed]);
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
              ? allTabActive
                ? 'नए मिक्स वीडियो लोड हो रहे हैं...'
                : isHindiQuery(query)
                ? 'नए हिंदी गाने लोड हो रहे हैं...'
                : 'नए भोजपुरी गाने लोड हो रहे हैं...'
              : pullDistance >= PULL_THRESHOLD
              ? 'छोड़ें — नए वीडियो लाने के लिए'
              : 'नए वीडियो लाने के लिए नीचे खींचें'}
          </span>
        </div>
      )}

      {player.track && (
        <div
          style={watchOpen && dragOffset > 0 ? { transform: `translateY(${dragOffset}px)`, transition: 'none' } : undefined}
          className={
            watchOpen
              ? 'fixed inset-0 z-50 flex flex-col bg-[#080808] transition-transform duration-200'
              : 'sticky top-0 z-40 border-b border-[#222] bg-black shadow-2xl'
          }
        >
          {watchOpen && (
            <div
              onPointerDown={handlePlayerPointerDown}
              onPointerMove={handlePlayerPointerMove}
              onPointerUp={handlePlayerPointerUp}
              onPointerCancel={handlePlayerPointerUp}
              onClick={() => {
                setWatchOpen(false);
                setDragOffset(0);
              }}
              className="flex h-9 w-full shrink-0 cursor-grab touch-none items-center justify-center gap-2 bg-[#111] active:cursor-grabbing"
            >
              <span className="h-1.5 w-12 rounded-full bg-zinc-400" />
              <span className="text-[10px] font-bold text-zinc-400">नीचे खींचें या टैप करें (छोटा करें)</span>
            </div>
          )}

          <div className="relative aspect-video w-full shrink-0 bg-black">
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

          <div
            onPointerDown={watchOpen ? handlePlayerPointerDown : undefined}
            onPointerMove={watchOpen ? handlePlayerPointerMove : undefined}
            onPointerUp={watchOpen ? handlePlayerPointerUp : undefined}
            onPointerCancel={watchOpen ? handlePlayerPointerUp : undefined}
            onClick={() => {
              if (!watchOpen) setWatchOpen(true);
            }}
            className={`flex shrink-0 touch-none items-center justify-between gap-2 border-b border-[#1f1f1f] bg-[#0d0d0d] px-3 py-2.5 ${
              !watchOpen ? 'cursor-pointer' : ''
            }`}
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-white">{player.track.title}</p>
              <p className="truncate text-[10px] text-zinc-400">
                {player.track.channel}
                {watchOpen ? ' • नीचे खींचकर छोटा करें' : ' • बड़ा करने के लिए टैप करें'}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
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
              {watchOpen && (
                <button
                  type="button"
                  onClick={() => {
                    setWatchOpen(false);
                    setDragOffset(0);
                  }}
                  aria-label="Minimize player"
                  className="rounded-full bg-[#1c1c1c] p-1.5 text-zinc-300 hover:text-white"
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={player.close}
                aria-label="Close video"
                className="rounded-full bg-[#1c1c1c] p-1.5 text-zinc-300 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {watchOpen && (
            <div className="flex-1 overflow-y-auto px-2.5 pb-20 pt-2">
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-xs font-bold text-cyan-300">इसी तरह के अगले वीडियो / गाने</span>
                {player.queueLoading && <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />}
              </div>

              <div className="space-y-3">
                {player.upNext.map((nextItem) => (
                  <VideoCard key={nextItem.id} item={nextItem} onPlay={handlePlaySong} />
                ))}
                {!player.queueLoading && player.upNext.length === 0 && (
                  <p className="py-6 text-center text-xs text-zinc-500">मिलते-जुलते वीडियो लोड हो रहे हैं...</p>
                )}
              </div>
            </div>
          )}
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
          <span>{allTabActive ? 'नए वीडियो' : isHindiQuery(query) ? 'नए हिंदी' : 'नए गाने'}</span>
        </button>

        {FEED_CATEGORIES.map((category) => {
          const isAllButton = category.label === 'सभी भोजपुरी' || category.label === 'सभी';
          const displayLabel = isAllButton ? 'सभी' : category.label;
          const isActive = isAllButton
            ? allTabActive
            : !allTabActive &&
              (category.label === 'हिंदी हिट्स'
                ? isHindiMix && query !== 'Bollywood Romantic Songs 2026' && query !== 'Hindi DJ Remix Party Songs 2026'
                : category.query === query);
          return (
            <button
              key={category.label}
              type="button"
              onClick={() => {
                if (isAllButton) {
                  setAllTabActive(true);
                  onSelectQuery(pickAllMixQuery(query));
                } else if (category.label === 'हिंदी हिट्स') {
                  setAllTabActive(false);
                  onSelectQuery(pickNextFreshQuery('Bollywood New Songs 2026'));
                } else {
                  setAllTabActive(false);
                  onSelectQuery(category.query);
                }
              }}
              aria-pressed={isActive}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs transition active:scale-95 ${
                isActive ? 'bg-white font-bold text-black' : 'bg-[#222] text-zinc-300 hover:bg-[#2c2c2c]'
              }`}
            >
              {displayLabel}
            </button>
          );
        })}
      </div>

      <div className="space-y-4 px-2 pb-4 pt-1">
        {source === 'loading' && (
          <div className="flex flex-col items-center gap-2 py-12 text-xs text-zinc-400">
            <Loader2 className="h-6 w-6 animate-spin text-red-500" />
            <p>
              {allTabActive
                ? 'ताज़ा मिक्स वीडियो लोड हो रहे हैं...'
                : isHindiQuery(query)
                ? 'ताज़ा हिंदी गाने लोड हो रहे हैं...'
                : 'ताज़ा भोजपुरी गाने लोड हो रहे हैं...'}
            </p>
          </div>
        )}

        {source === 'curated' && (
          <button
            type="button"
            onClick={triggerFreshRefresh}
            className="mx-auto flex items-center gap-1.5 rounded-full border border-[#2a2a2a] bg-[#141414] px-3.5 py-1.5 text-[11px] font-semibold text-cyan-300 transition hover:bg-[#1a1a1a] active:scale-95"
          >
            <RotateCw className="h-3.5 w-3.5" />
            लाइव नए वीडियो देखें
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
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> और नए वीडियो लोड हो रहे हैं...
              </span>
            ) : (
              <button
                type="button"
                onClick={loadMore}
                className="rounded-full border border-[#2d2d2d] bg-[#161616] px-4 py-1.5 text-[11px] font-semibold text-zinc-200 transition hover:border-cyan-400/50 active:scale-95"
              >
                और नए वीडियो लोड करें
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
