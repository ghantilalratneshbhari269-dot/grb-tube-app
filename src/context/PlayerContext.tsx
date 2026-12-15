import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { MediaSession } from '@jofr/capacitor-media-session';
import { createPlayer, type YTPlayer } from '@/lib/ytPlayer';
import { GRB_SERVER_URL, searchVideos, thumbnailUrl, type FeedItem, type PlayerTrack } from '@/lib/youtube';
import { PlayerContext, type PlaybackStatus, type PlayerContextValue } from '@/context/playerContext';

const RELATED_THRESHOLD = 3;
const RELATED_FETCH_LIMIT = 8;
const SEEK_SECONDS = 10;

const SAFE_LOCAL_ARTWORK = [
  {
    src: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    sizes: '96x96',
    type: 'image/png',
  },
];

const BHOJPURI_KEYWORDS =
  /(bhojpuri|भोजपुरी|pawan singh|पवन सिंह|khesari|खेसारी|shilpi raj|शिल्पी राज|neelkamal|नीलकमल|arvind akela|kallu|कल्लू|pramod premi|प्रमोद प्रेमी|rites[h]? pandey|रितेश पांडे|dinesh lal|nirahua|निरहुआ|ant[a]?ra singh|अंतरा सिंह|samar singh|समर सिंह|tuntun yadav|टुनटुन यादव|gunjan singh|गुंजन सिंह|ankush raja|अंकुश राजा|magahi|मगही|maithili|मैथिली|wave music|aadishakti|worldwide records bhojpuri|saregama hum bhojpuri|team films bhojpuri|annapurna films|vr music)/i;

function detectSongLanguage(item: FeedItem): 'bhojpuri' | 'hindi' {
  const combined = `${item.title} ${item.channel}`;
  return BHOJPURI_KEYWORDS.test(combined) ? 'bhojpuri' : 'hindi';
}

function setSafeMediaMetadata(item: FeedItem) {
  const title = item.title || 'GRB Tube';
  const artist = item.channel || 'GRB Music';
  try {
    if ('mediaSession' in navigator && typeof MediaMetadata !== 'undefined') {
      navigator.mediaSession.metadata = new MediaMetadata({
        title,
        artist,
        album: 'GRB Tube',
        artwork: SAFE_LOCAL_ARTWORK,
      });
    }
  } catch {}
  try {
    MediaSession.setMetadata({
      title,
      artist,
      album: 'GRB Tube',
      artwork: SAFE_LOCAL_ARTWORK,
    }).catch(() => {});
  } catch {}
}

function setSafePlaybackState(state: MediaSessionPlaybackState) {
  try {
    if ('mediaSession' in navigator) {
      navigator.mediaSession.playbackState = state;
    }
  } catch {}
  try {
    MediaSession.setPlaybackState({ playbackState: state }).catch(() => {});
  } catch {}
}

function updateSafePosition(duration: number, position: number) {
  if (!Number.isFinite(duration) || duration <= 1 || !Number.isFinite(position) || position < 0) return;
  const safePos = Math.min(position, duration);
  try {
    if ('mediaSession' in navigator && 'setPositionState' in navigator.mediaSession) {
      navigator.mediaSession.setPositionState({
        duration,
        playbackRate: 1,
        position: safePos,
      });
    }
  } catch {}
  try {
    MediaSession.setPositionState({
      duration,
      playbackRate: 1,
      position: safePos,
    }).catch(() => {});
  } catch {}
}

function relatedQueryFor(item: FeedItem): string {
  const lang = detectSongLanguage(item);
  const cleanTitle = item.title.split('|')[0].replace(/[#].*$/, '').trim();
  const base = `${item.channel} ${cleanTitle}`.slice(0, 140).trim() || item.channel;
  return lang === 'bhojpuri' ? `${base} Bhojpuri song` : `${base} Hindi Bollywood song`;
}

function parkHostInBackground(el: HTMLDivElement) {
  el.style.position = 'fixed';
  el.style.top = '0px';
  el.style.left = '0px';
  el.style.width = '320px';
  el.style.height = '180px';
  el.style.opacity = '0.01';
  el.style.pointerEvents = 'none';
  el.style.zIndex = '-1';
  if (typeof document !== 'undefined' && document.body && el.parentElement !== document.body) {
    document.body.appendChild(el);
  }
}

interface PlayerProviderProps {
  children: ReactNode;
}

export function PlayerProvider({ children }: PlayerProviderProps) {
  const [hostEl] = useState(() => {
    const el = document.createElement('div');
    parkHostInBackground(el);
    return el;
  });

  const [track, setTrack] = useState<PlayerTrack | null>(null);
  const [status, setStatus] = useState<PlaybackStatus>('idle');
  const [isPlaying, setIsPlaying] = useState(false);
  const [upNext, setUpNext] = useState<FeedItem[]>([]);
  const [queueLoading, setQueueLoading] = useState(false);
  const [canSkip, setCanSkip] = useState(false);

  const proxyVideoRef = useRef<HTMLVideoElement | null>(null);
  const surfaceElRef = useRef<HTMLDivElement | null>(null);
  const usingProxyVideoRef = useRef(false);
  const playerRef = useRef<YTPlayer | null>(null);
  const playerPromiseRef = useRef<Promise<YTPlayer> | null>(null);
  const userPausedRef = useRef(false);
  const requestIdRef = useRef(0);
  const queueRef = useRef<FeedItem[]>([]);
  const currentItemRef = useRef<FeedItem | null>(null);
  const upNextRef = useRef<FeedItem[]>([]);
  const playedRef = useRef<Set<string>>(new Set());
  const failedRef = useRef<Set<string>>(new Set());
  const fetchingRef = useRef(false);
  const stateHandlerRef = useRef<(state: number) => void>(() => undefined);
  const errorHandlerRef = useRef<() => void>(() => undefined);
  const playNextRef = useRef<() => void>(() => undefined);

  const renderSurface = useCallback(() => {
    const el = surfaceElRef.current;
    const proxyVideo = proxyVideoRef.current;
    if (!el) {
      parkHostInBackground(hostEl);
      if (proxyVideo && proxyVideo.parentElement && proxyVideo.parentElement !== document.body) {
        proxyVideo.style.position = 'fixed';
        proxyVideo.style.width = '1px';
        proxyVideo.style.height = '1px';
        proxyVideo.style.opacity = '0.01';
        proxyVideo.style.pointerEvents = 'none';
        proxyVideo.style.zIndex = '-1';
        document.body.appendChild(proxyVideo);
      }
      return;
    }

    el.innerHTML = '';
    if (usingProxyVideoRef.current && proxyVideo) {
      parkHostInBackground(hostEl);
      proxyVideo.style.position = 'relative';
      proxyVideo.style.width = '100%';
      proxyVideo.style.height = '100%';
      proxyVideo.style.opacity = '1';
      proxyVideo.style.pointerEvents = 'auto';
      proxyVideo.style.zIndex = '10';
      el.appendChild(proxyVideo);
    } else {
      hostEl.style.position = 'relative';
      hostEl.style.top = '0';
      hostEl.style.left = '0';
      hostEl.style.width = '100%';
      hostEl.style.height = '100%';
      hostEl.style.opacity = '1';
      hostEl.style.pointerEvents = 'auto';
      hostEl.style.zIndex = '10';
      el.appendChild(hostEl);
    }
  }, [hostEl]);

  const attachVideoSurface = useCallback(
    (el: HTMLDivElement | null) => {
      surfaceElRef.current = el;
      renderSurface();
    },
    [renderSurface]
  );

  useEffect(() => {
    const video = document.createElement('video');
    video.preload = 'auto';
    video.playsInline = true;
    video.controls = true;
    video.setAttribute('playsinline', 'true');
    video.style.backgroundColor = '#000';
    video.style.objectFit = 'contain';
    proxyVideoRef.current = video;

    const onPlay = () => {
      if (!usingProxyVideoRef.current) return;
      setStatus('ready');
      setIsPlaying(true);
      const current = currentItemRef.current;
      if (current) setSafeMediaMetadata(current);
      setSafePlaybackState('playing');
    };

    const onPause = () => {
      if (!usingProxyVideoRef.current) return;
      if (document.hidden && !userPausedRef.current) {
        setTimeout(() => {
          video.play().catch(() => {});
        }, 120);
        return;
      }
      setStatus('ready');
      setIsPlaying(false);
      setSafePlaybackState('paused');
    };

    const onEnded = () => {
      if (!usingProxyVideoRef.current) return;
      setStatus('ready');
      setIsPlaying(false);
      setSafePlaybackState('paused');
      playNextRef.current();
    };

    const onTimeUpdate = () => {
      if (!usingProxyVideoRef.current) return;
      updateSafePosition(video.duration, video.currentTime);
    };

    const onError = () => {
      if (!usingProxyVideoRef.current) return;
      const current = currentItemRef.current;
      if (current) failedRef.current.add(current.id);
      setStatus('error');
      setIsPlaying(false);
      setSafePlaybackState('none');
    };

    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    video.addEventListener('ended', onEnded);
    video.addEventListener('timeupdate', onTimeUpdate);
    video.addEventListener('error', onError);

    return () => {
      video.pause();
      video.src = '';
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('ended', onEnded);
      video.removeEventListener('timeupdate', onTimeUpdate);
      video.removeEventListener('error', onError);
      proxyVideoRef.current = null;
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      if (usingProxyVideoRef.current) {
        const video = proxyVideoRef.current;
        if (video && !userPausedRef.current) {
          if (document.hidden && video.paused && video.src) {
            video.play().catch(() => {});
          }
          updateSafePosition(video.duration, video.currentTime);
        }
        return;
      }
      if (playerRef.current && !userPausedRef.current) {
        try {
          const state = playerRef.current.getPlayerState();
          if (document.hidden && state !== 1 && state !== 3) {
            playerRef.current.playVideo();
          }
          updateSafePosition(playerRef.current.getDuration(), playerRef.current.getCurrentTime());
        } catch {}
      }
    }, 1000);

    return () => {
      clearInterval(timer);
      try {
        playerRef.current?.destroy();
      } catch {}
    };
  }, []);

  const updateUpNext = useCallback(() => {
    const current = currentItemRef.current;
    if (!current) {
      upNextRef.current = [];
      setUpNext([]);
      return;
    }
    const currentLang = detectSongLanguage(current);
    const queue = queueRef.current;
    const index = queue.findIndex((item) => item.id === current.id);
    const candidates = index >= 0 ? queue.slice(index + 1) : queue.filter((item) => !playedRef.current.has(item.id));
    const filtered = candidates.filter(
      (item) =>
        !failedRef.current.has(item.id) &&
        !playedRef.current.has(item.id) &&
        detectSongLanguage(item) === currentLang
    );
    upNextRef.current = filtered;
    setUpNext(filtered);
    setCanSkip(index > 0 || filtered.length > 0);
  }, []);

  const ensureRelated = useCallback(async (): Promise<void> => {
    const current = currentItemRef.current;
    if (!current || fetchingRef.current) return;
    if (upNextRef.current.length >= RELATED_THRESHOLD) return;
    fetchingRef.current = true;
    setQueueLoading(true);
    const targetLang = detectSongLanguage(current);
    try {
      const videos = await searchVideos(relatedQueryFor(current));
      if (currentItemRef.current !== current) return;
      const known = new Set<string>();
      for (const item of queueRef.current) known.add(item.id);
      for (const id of playedRef.current) known.add(id);
      for (const id of failedRef.current) known.add(id);
      const sameLangFresh = videos
        .filter((item) => !known.has(item.id) && detectSongLanguage(item) === targetLang)
        .slice(0, RELATED_FETCH_LIMIT);
      if (sameLangFresh.length > 0) {
        queueRef.current = [...queueRef.current, ...sameLangFresh];
        updateUpNext();
      }
    } catch {} finally {
      fetchingRef.current = false;
      setQueueLoading(false);
    }
  }, [updateUpNext]);

  const startProxyVideo = useCallback(
    async (item: FeedItem) => {
      const video = proxyVideoRef.current;
      if (!video) {
        setStatus('error');
        return;
      }
      try {
        playerRef.current?.stopVideo();
      } catch {}
      usingProxyVideoRef.current = true;
      renderSurface();
      video.src = `${GRB_SERVER_URL}/video/${encodeURIComponent(item.id)}`;
      try {
        await video.play();
      } catch {}
    },
    [renderSurface]
  );

  const ensurePlayerReady = useCallback((): Promise<YTPlayer> => {
    if (playerRef.current) return Promise.resolve(playerRef.current);
    if (playerPromiseRef.current) return playerPromiseRef.current;
    playerPromiseRef.current = createPlayer(hostEl, {
      width: '100%',
      height: '100%',
      playerVars: { autoplay: 1, playsinline: 1, rel: 0, modestbranding: 1, controls: 1 },
      events: {
        onStateChange: (event) => stateHandlerRef.current(event.data),
        onError: () => errorHandlerRef.current(),
      },
    })
      .then((player) => {
        playerRef.current = player;
        playerPromiseRef.current = null;
        return player;
      })
      .catch((error: unknown) => {
        playerPromiseRef.current = null;
        throw error;
      });
    return playerPromiseRef.current;
  }, [hostEl]);

  const play = useCallback(
    async (item: FeedItem, queue: FeedItem[] = []) => {
      userPausedRef.current = false;
      const requestId = ++requestIdRef.current;
      const targetLang = detectSongLanguage(item);
      const base = (queue.length > 0 ? queue : queueRef.current).filter(
        (entry) => entry.id === item.id || detectSongLanguage(entry) === targetLang
      );
      const withItem = base.some((entry) => entry.id === item.id) ? base : [item, ...base];
      queueRef.current = withItem;
      currentItemRef.current = item;
      playedRef.current.add(item.id);
      updateUpNext();

      setTrack({ id: item.id, title: item.title, channel: item.channel, thumbnail: thumbnailUrl(item.id) });
      setStatus('loading');
      setIsPlaying(false);
      setSafeMediaMetadata(item);
      setSafePlaybackState('playing');

      usingProxyVideoRef.current = false;
      if (proxyVideoRef.current) {
        proxyVideoRef.current.pause();
        proxyVideoRef.current.removeAttribute('src');
      }
      renderSurface();

      void ensureRelated();

      try {
        const player = await ensurePlayerReady();
        if (requestId !== requestIdRef.current) return;
        player.loadVideoById(item.id);
        player.playVideo();
      } catch {
        if (requestId === requestIdRef.current) {
          await startProxyVideo(item);
        }
      }
    },
    [ensurePlayerReady, ensureRelated, renderSurface, startProxyVideo, updateUpNext]
  );

  useEffect(() => {
    void ensurePlayerReady().catch(() => undefined);
  }, [ensurePlayerReady]);

  const playNext = useCallback(() => {
    userPausedRef.current = false;
    const requestId = requestIdRef.current;
    const next = upNextRef.current[0];
    if (next) {
      void play(next, queueRef.current);
      return;
    }
    void ensureRelated().then(() => {
      if (requestIdRef.current !== requestId) return;
      const fresh = upNextRef.current[0];
      if (fresh) void play(fresh, queueRef.current);
    });
  }, [ensureRelated, play]);

  const playPrevious = useCallback(() => {
    userPausedRef.current = false;
    const current = currentItemRef.current;
    if (!current) return;
    const queue = queueRef.current;
    const index = queue.findIndex((item) => item.id === current.id);
    if (index > 0) {
      void play(queue[index - 1], queue);
      return;
    }
    if (usingProxyVideoRef.current && proxyVideoRef.current) {
      proxyVideoRef.current.currentTime = 0;
      proxyVideoRef.current.play().catch(() => {});
      return;
    }
    const player = playerRef.current;
    if (player) {
      try {
        player.seekTo(0, true);
        player.playVideo();
      } catch {}
    }
  }, [play]);

  useEffect(() => {
    playNextRef.current = playNext;
  }, [playNext]);

  useEffect(() => {
    stateHandlerRef.current = (state: number) => {
      if (usingProxyVideoRef.current) return;
      if (state === 1) {
        setStatus('ready');
        setIsPlaying(true);
        const current = currentItemRef.current;
        if (current) setSafeMediaMetadata(current);
        setSafePlaybackState('playing');
      } else if (state === 2) {
        if (document.hidden && !userPausedRef.current) {
          setTimeout(() => {
            try {
              playerRef.current?.playVideo();
            } catch {}
          }, 120);
          return;
        }
        setStatus('ready');
        setIsPlaying(false);
        setSafePlaybackState('paused');
      } else if (state === 5) {
        setStatus('ready');
        setIsPlaying(false);
        setSafePlaybackState('paused');
      } else if (state === 0) {
        setStatus('ready');
        setIsPlaying(false);
        setSafePlaybackState('paused');
        playNextRef.current();
      }
    };
  }, []);

  useEffect(() => {
    errorHandlerRef.current = () => {
      if (usingProxyVideoRef.current) return;
      const current = currentItemRef.current;
      if (current) {
        void startProxyVideo(current);
      }
    };
  }, [startProxyVideo]);

  const togglePlayPause = useCallback(() => {
    if (usingProxyVideoRef.current && proxyVideoRef.current) {
      if (!proxyVideoRef.current.paused) {
        userPausedRef.current = true;
        proxyVideoRef.current.pause();
      } else {
        userPausedRef.current = false;
        proxyVideoRef.current.play().catch(() => {});
      }
      return;
    }
    const player = playerRef.current;
    if (!player) return;
    let state = -1;
    try { state = player.getPlayerState(); } catch { return; }
    if (state === 1 || state === 3) {
      userPausedRef.current = true;
      player.pauseVideo();
    } else {
      userPausedRef.current = false;
      player.playVideo();
    }
  }, []);

  const seekBy = useCallback((seconds: number) => {
    if (usingProxyVideoRef.current && proxyVideoRef.current) {
      const nextTime = Math.max(0, proxyVideoRef.current.currentTime + seconds);
      proxyVideoRef.current.currentTime = Number.isFinite(proxyVideoRef.current.duration)
        ? Math.min(proxyVideoRef.current.duration, nextTime)
        : nextTime;
      return;
    }
    const player = playerRef.current;
    if (!player) return;
    try {
      const now = player.getCurrentTime();
      player.seekTo(Math.max(0, now + seconds), true);
    } catch {}
  }, []);

  useEffect(() => {
    const handlers: [MediaSessionAction, () => void][] = [
      [
        'play',
        () => {
          userPausedRef.current = false;
          if (usingProxyVideoRef.current && proxyVideoRef.current) {
            proxyVideoRef.current.play().catch(() => {});
          } else {
            playerRef.current?.playVideo();
          }
        },
      ],
      [
        'pause',
        () => {
          userPausedRef.current = true;
          if (usingProxyVideoRef.current && proxyVideoRef.current) {
            proxyVideoRef.current.pause();
          } else {
            playerRef.current?.pauseVideo();
          }
        },
      ],
      ['previoustrack', playPrevious],
      ['nexttrack', playNext],
      ['seekbackward', () => seekBy(-SEEK_SECONDS)],
      ['seekforward', () => seekBy(SEEK_SECONDS)],
    ];

    for (const [action, handler] of handlers) {
      try {
        if ('mediaSession' in navigator) {
          navigator.mediaSession.setActionHandler(action, handler);
        }
      } catch {}
      try {
        MediaSession.setActionHandler({ action }, handler).catch(() => {});
      } catch {}
    }

    return () => {
      for (const [action] of handlers) {
        try {
          if ('mediaSession' in navigator) {
            navigator.mediaSession.setActionHandler(action, null);
          }
        } catch {}
        try {
          MediaSession.setActionHandler({ action }, null).catch(() => {});
        } catch {}
      }
    };
  }, [playNext, playPrevious, seekBy]);

  const close = useCallback(() => {
    userPausedRef.current = true;
    usingProxyVideoRef.current = false;
    requestIdRef.current++;
    queueRef.current = [];
    currentItemRef.current = null;
    upNextRef.current = [];
    playedRef.current = new Set();
    setUpNext([]);
    setSafePlaybackState('none');
    setTrack(null);
    setStatus('idle');
    setIsPlaying(false);
    setCanSkip(false);
    if (proxyVideoRef.current) {
      proxyVideoRef.current.pause();
      proxyVideoRef.current.removeAttribute('src');
    }
    try { playerRef.current?.stopVideo(); } catch {}
  }, []);

  const value = useMemo<PlayerContextValue>(
    () => ({
      track,
      status,
      isPlaying,
      canSkip,
      upNext,
      queueLoading,
      play,
      togglePlayPause,
      playNext,
      playPrevious,
      seekBy,
      close,
      attachVideoSurface,
    }),
    [track, status, isPlaying, canSkip, upNext, queueLoading, play, togglePlayPause, playNext, playPrevious, seekBy, close, attachVideoSurface]
  );

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}
