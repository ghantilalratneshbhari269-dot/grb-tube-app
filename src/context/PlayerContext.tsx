import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { MediaSession } from '@jofr/capacitor-media-session';
import { createPlayer, type YTPlayer } from '@/lib/ytPlayer';
import { fetchDirectAudioUrl, searchVideos, thumbnailUrl, type FeedItem, type PlayerTrack } from '@/lib/youtube';
import { PlayerContext, type PlaybackStatus, type PlayerContextValue } from '@/context/playerContext';

const RELATED_THRESHOLD = 3;
const RELATED_FETCH_LIMIT = 5;
const SEEK_SECONDS = 10;

const SILENT_WAV =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

function setMediaSessionMetadata(item: FeedItem) {
  const artwork = [
    { src: thumbnailUrl(item.id), sizes: '480x360', type: 'image/jpeg' },
    { src: `https://i.ytimg.com/vi/${item.id}/maxresdefault.jpg`, sizes: '1280x720', type: 'image/jpeg' },
  ];

  if ('mediaSession' in navigator && typeof MediaMetadata !== 'undefined') {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: item.title,
      artist: item.channel,
      album: 'GRB Tube',
      artwork,
    });
  }

  MediaSession.setMetadata({
    title: item.title,
    artist: item.channel,
    album: 'GRB Tube',
    artwork,
  }).catch(() => {});
}

function setMediaSessionPlaybackState(state: MediaSessionPlaybackState) {
  if ('mediaSession' in navigator) {
    navigator.mediaSession.playbackState = state;
  }
  MediaSession.setPlaybackState({ playbackState: state }).catch(() => {});
}

function updateMediaPosition(duration: number, position: number, playbackRate = 1) {
  if (duration > 0 && Number.isFinite(duration)) {
    if ('mediaSession' in navigator && 'setPositionState' in navigator.mediaSession) {
      try {
        navigator.mediaSession.setPositionState({
          duration,
          playbackRate,
          position: Math.min(position, duration),
        });
      } catch {}
    }
    MediaSession.setPositionState({
      duration,
      playbackRate,
      position: Math.min(position, duration),
    }).catch(() => {});
  }
}

function relatedQueryFor(item: FeedItem): string {
  const cleanTitle = item.title.split('|')[0].replace(/[#].*$/, '').trim();
  return `${item.channel} ${cleanTitle}`.slice(0, 180).trim() || item.channel;
}

function parkHostElement(el: HTMLDivElement) {
  el.style.position = 'fixed';
  el.style.top = '0px';
  el.style.left = '0px';
  el.style.width = '320px';
  el.style.height = '180px';
  el.style.opacity = '0.01';
  el.style.pointerEvents = 'none';
  el.style.zIndex = '-1';
  if (el.parentElement !== document.body && document.body) {
    document.body.appendChild(el);
  }
}

interface PlayerProviderProps {
  children: ReactNode;
}

export function PlayerProvider({ children }: PlayerProviderProps) {
  const [hostEl] = useState(() => {
    const el = document.createElement('div');
    el.style.background = '#000';
    if (typeof document !== 'undefined' && document.body) {
      parkHostElement(el);
    }
    return el;
  });

  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const [track, setTrack] = useState<PlayerTrack | null>(null);
  const [status, setStatus] = useState<PlaybackStatus>('idle');
  const [isPlaying, setIsPlaying] = useState(false);
  const [upNext, setUpNext] = useState<FeedItem[]>([]);
  const [queueLoading, setQueueLoading] = useState(false);
  const [canSkip, setCanSkip] = useState(false);

  const playerRef = useRef<YTPlayer | null>(null);
  const playerPromiseRef = useRef<Promise<YTPlayer> | null>(null);
  const bgAudioRef = useRef<HTMLAudioElement | null>(null);
  const keepAliveAudioRef = useRef<HTMLAudioElement | null>(null);
  const bgModeRef = useRef(false);
  const userPausedRef = useRef(false);
  const audioUrlCacheRef = useRef>(new Map());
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

  useEffect(() => {
    if (!surfaceRef.current && document.body && hostEl.parentElement !== document.body) {
      parkHostElement(hostEl);
    }
  }, [hostEl]);

  const attachVideoSurface = useCallback((el: HTMLDivElement | null) => {
    surfaceRef.current = el;
    if (el) {
      hostEl.style.position = 'relative';
      hostEl.style.top = 'auto';
      hostEl.style.left = 'auto';
      hostEl.style.width = '100%';
      hostEl.style.height = '100%';
      hostEl.style.opacity = '1';
      hostEl.style.pointerEvents = 'auto';
      hostEl.style.zIndex = '1';
      el.appendChild(hostEl);
      const iframe = hostEl.querySelector('iframe');
      if (iframe) {
        iframe.style.width = '100%';
        iframe.style.height = '100%';
        iframe.style.display = 'block';
      }
    } else {
      parkHostElement(hostEl);
    }
  }, [hostEl]);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.setAttribute('playsinline', 'true');
    audio.onplay = () => {
      if (bgModeRef.current) {
        setIsPlaying(true);
        setMediaSessionPlaybackState('playing');
      }
    };
    audio.onpause = () => {
      if (bgModeRef.current && userPausedRef.current) {
        setIsPlaying(false);
        setMediaSessionPlaybackState('paused');
      }
    };
    audio.onended = () => {
      if (bgModeRef.current) {
        playNextRef.current();
      }
    };
    bgAudioRef.current = audio;

    const keepAlive = new Audio(SILENT_WAV);
    keepAlive.loop = true;
    keepAlive.volume = 0.01;
    keepAliveAudioRef.current = keepAlive;

    const timer = setInterval(() => {
      if (bgModeRef.current && bgAudioRef.current && !bgAudioRef.current.paused) {
        updateMediaPosition(bgAudioRef.current.duration || 0, bgAudioRef.current.currentTime || 0, 1);
      } else if (playerRef.current && !userPausedRef.current) {
        try {
          const state = playerRef.current.getPlayerState();
          if (document.hidden && state !== 1 && state !== 3) {
            playerRef.current.playVideo();
          }
          const d = playerRef.current.getDuration();
          const c = playerRef.current.getCurrentTime();
          updateMediaPosition(d, c, 1);
        } catch {}
      }
    }, 1000);

    return () => {
      clearInterval(timer);
      audio.pause();
      audio.src = '';
      keepAlive.pause();
      try {
        playerRef.current?.destroy();
      } catch {}
    };
  }, []);

  useEffect(() => {
    const handleBackgroundTransition = async () => {
      const player = playerRef.current;
      const audio = bgAudioRef.current;
      const current = currentItemRef.current;
      if (!player || !current || userPausedRef.current) return;

      keepAliveAudioRef.current?.play().catch(() => {});
      setMediaSessionMetadata(current);
      setMediaSessionPlaybackState('playing');

      try {
        player.playVideo();
      } catch {}

      if (!audio || bgModeRef.current) return;

      let currentTime = 0;
      try {
        currentTime = player.getCurrentTime();
      } catch {}

      let streamUrl = audioUrlCacheRef.current.get(current.id) ?? null;
      if (!streamUrl) {
        streamUrl = await fetchDirectAudioUrl(current.id);
        if (streamUrl) audioUrlCacheRef.current.set(current.id, streamUrl);
      }

      if (streamUrl && document.hidden && !userPausedRef.current && currentItemRef.current?.id === current.id) {
        audio.volume = 1;
        audio.src = streamUrl;
        if (currentTime > 0) {
          try { audio.currentTime = currentTime; } catch {}
        }
        try {
          await audio.play();
          bgModeRef.current = true;
          player.pauseVideo();
          setMediaSessionMetadata(current);
          setMediaSessionPlaybackState('playing');
        } catch {
          bgModeRef.current = false;
          try { player.playVideo(); } catch {}
        }
      }
    };

    const restoreForegroundVideo = () => {
      const player = playerRef.current;
      const audio = bgAudioRef.current;
      if (!player) return;

      if (audio && bgModeRef.current) {
        bgModeRef.current = false;
        const resumeTime = audio.currentTime || 0;
        audio.pause();
        try {
          if (resumeTime > 0) player.seekTo(resumeTime, true);
        } catch {}
      }

      if (!userPausedRef.current) {
        try { player.playVideo(); } catch {}
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        void handleBackgroundTransition();
      } else {
        restoreForegroundVideo();
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const updateUpNext = useCallback(() => {
    const current = currentItemRef.current;
    if (!current) {
      upNextRef.current = [];
      setUpNext([]);
      return;
    }
    const queue = queueRef.current;
    const index = queue.findIndex((item) => item.id === current.id);
    const candidates = index >= 0 ? queue.slice(index + 1) : queue.filter((item) => !playedRef.current.has(item.id));
    const filtered = candidates.filter((item) => !failedRef.current.has(item.id) && !playedRef.current.has(item.id));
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
    try {
      const videos = await searchVideos(relatedQueryFor(current));
      if (currentItemRef.current !== current) return;
      const known = new Set<string>();
      for (const item of queueRef.current) known.add(item.id);
      for (const id of playedRef.current) known.add(id);
      for (const id of failedRef.current) known.add(id);
      const fresh = videos.filter((item) => !known.has(item.id)).slice(0, RELATED_FETCH_LIMIT);
      if (fresh.length > 0) {
        queueRef.current = [...queueRef.current, ...fresh];
        updateUpNext();
      }
    } catch {} finally {
      fetchingRef.current = false;
      setQueueLoading(false);
    }
  }, [updateUpNext]);

  const ensurePlayerReady = useCallback((): Promise<YTPlayer> => {
    if (playerRef.current) return Promise.resolve(playerRef.current);
    if (playerPromiseRef.current) return playerPromiseRef.current;
    if (!surfaceRef.current && document.body && hostEl.parentElement !== document.body) {
      parkHostElement(hostEl);
    }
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
      keepAliveAudioRef.current?.play().catch(() => {});

      const requestId = ++requestIdRef.current;
      const base = queue.length > 0 ? queue : queueRef.current;
      const withItem = base.some((entry) => entry.id === item.id) ? base : [item, ...base];
      queueRef.current = withItem;
      currentItemRef.current = item;
      playedRef.current.add(item.id);
      updateUpNext();

      setTrack({ id: item.id, title: item.title, channel: item.channel, thumbnail: thumbnailUrl(item.id) });
      setStatus('loading');
      setIsPlaying(false);
      setMediaSessionMetadata(item);
      setMediaSessionPlaybackState('playing');

      void fetchDirectAudioUrl(item.id).then((url) => {
        if (url) audioUrlCacheRef.current.set(item.id, url);
      });

      bgModeRef.current = false;
      if (bgAudioRef.current) bgAudioRef.current.pause();

      const readyPlayer = playerRef.current;
      if (readyPlayer) {
        try {
          readyPlayer.loadVideoById(item.id);
          readyPlayer.playVideo();
          void ensureRelated();
          return;
        } catch {
          playerRef.current = null;
        }
      }

      try {
        const player = await ensurePlayerReady();
        if (requestId !== requestIdRef.current) return;
        player.loadVideoById(item.id);
        player.playVideo();
      } catch {
        if (requestId === requestIdRef.current) setStatus('error');
      }
      void ensureRelated();
    },
    [ensurePlayerReady, ensureRelated, updateUpNext]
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
    if (bgModeRef.current && bgAudioRef.current) {
      bgAudioRef.current.currentTime = 0;
      bgAudioRef.current.play().catch(() => {});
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
      if (bgModeRef.current) return;
      if (state === 1) {
        setStatus('ready');
        setIsPlaying(true);
        keepAliveAudioRef.current?.play().catch(() => {});
        const current = currentItemRef.current;
        if (current) setMediaSessionMetadata(current);
        setMediaSessionPlaybackState('playing');
      } else if (state === 2) {
        if (document.hidden && !userPausedRef.current) {
          keepAliveAudioRef.current?.play().catch(() => {});
          setTimeout(() => {
            try {
              playerRef.current?.playVideo();
            } catch {}
          }, 120);
          return;
        }
        setStatus('ready');
        setIsPlaying(false);
        keepAliveAudioRef.current?.pause();
        setMediaSessionPlaybackState('paused');
      } else if (state === 5) {
        setStatus('ready');
        setIsPlaying(false);
        setMediaSessionPlaybackState('paused');
      } else if (state === 0) {
        setStatus('ready');
        setIsPlaying(false);
        setMediaSessionPlaybackState('paused');
        playNextRef.current();
      }
    };
  }, []);

  useEffect(() => {
    errorHandlerRef.current = () => {
      const current = currentItemRef.current;
      if (current) failedRef.current.add(current.id);
      updateUpNext();
      setStatus('error');
      setIsPlaying(false);
      keepAliveAudioRef.current?.pause();
      setMediaSessionPlaybackState('none');
    };
  }, [updateUpNext]);

  const togglePlayPause = useCallback(() => {
    if (bgModeRef.current && bgAudioRef.current) {
      if (bgAudioRef.current.paused) {
        userPausedRef.current = false;
        keepAliveAudioRef.current?.play().catch(() => {});
        bgAudioRef.current.play().catch(() => {});
      } else {
        userPausedRef.current = true;
        keepAliveAudioRef.current?.pause();
        bgAudioRef.current.pause();
      }
      return;
    }
    const player = playerRef.current;
    if (!player) return;
    let state = -1;
    try { state = player.getPlayerState(); } catch { return; }
    if (state === 1 || state === 3) {
      userPausedRef.current = true;
      keepAliveAudioRef.current?.pause();
      player.pauseVideo();
    } else {
      userPausedRef.current = false;
      keepAliveAudioRef.current?.play().catch(() => {});
      player.playVideo();
    }
  }, []);

  const seekBy = useCallback((seconds: number) => {
    if (bgModeRef.current && bgAudioRef.current) {
      bgAudioRef.current.currentTime = Math.max(0, bgAudioRef.current.currentTime + seconds);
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
    const playFromMediaSession = () => {
      userPausedRef.current = false;
      keepAliveAudioRef.current?.play().catch(() => {});
      if (bgModeRef.current && bgAudioRef.current) {
        bgAudioRef.current.play().catch(() => {});
        return;
      }
      playerRef.current?.playVideo();
    };
    const pauseFromMediaSession = () => {
      userPausedRef.current = true;
      keepAliveAudioRef.current?.pause();
      if (bgModeRef.current && bgAudioRef.current) {
        bgAudioRef.current.pause();
        return;
      }
      playerRef.current?.pauseVideo();
    };

    const handlers: [MediaSessionAction, () => void][] = [
      ['play', playFromMediaSession],
      ['pause', pauseFromMediaSession],
      ['previoustrack', playPrevious],
      ['nexttrack', playNext],
      ['seekbackward', () => seekBy(-SEEK_SECONDS)],
      ['seekforward', () => seekBy(SEEK_SECONDS)],
    ];

    for (const [action, handler] of handlers) {
      if ('mediaSession' in navigator) {
        try { navigator.mediaSession.setActionHandler(action, handler); } catch {}
      }
      MediaSession.setActionHandler({ action }, handler).catch(() => {});
    }

    return () => {
      for (const [action] of handlers) {
        if ('mediaSession' in navigator) {
          try { navigator.mediaSession.setActionHandler(action, null); } catch {}
        }
        MediaSession.setActionHandler({ action }, null).catch(() => {});
      }
    };
  }, [playNext, playPrevious, seekBy]);

  const close = useCallback(() => {
    userPausedRef.current = true;
    requestIdRef.current++;
    bgModeRef.current = false;
    if (bgAudioRef.current) {
      bgAudioRef.current.pause();
      bgAudioRef.current.src = '';
    }
    keepAliveAudioRef.current?.pause();
    queueRef.current = [];
    currentItemRef.current = null;
    upNextRef.current = [];
    playedRef.current = new Set();
    setUpNext([]);
    try { playerRef.current?.stopVideo(); } catch {}
    setMediaSessionPlaybackState('none');
    setTrack(null);
    setStatus('idle');
    setIsPlaying(false);
    setCanSkip(false);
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
