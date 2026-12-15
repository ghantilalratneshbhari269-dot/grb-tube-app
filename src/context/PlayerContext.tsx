import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { MediaSession } from '@jofr/capacitor-media-session';
import { createPlayer, type YTPlayer } from '@/lib/ytPlayer';
import { fetchStreamLinks, searchVideos, thumbnailUrl, type FeedItem, type PlayerTrack } from '@/lib/youtube';
import { PlayerContext, type PlaybackStatus, type PlayerContextValue } from '@/context/playerContext';

const RELATED_THRESHOLD = 3;
const RELATED_FETCH_LIMIT = 8;
const SEEK_SECONDS = 10;

// Tiny 1x1 transparent PNG so MediaSessionPlugin.java:131 never receives null artwork
const SAFE_LOCAL_ARTWORK = [
  {
    src: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    sizes: '96x96',
    type: 'image/png',
  },
];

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
  const cleanTitle = item.title.split('|')[0].replace(/[#].*$/, '').trim();
  return `${item.channel} ${cleanTitle}`.slice(0, 180).trim() || item.channel;
}

interface PlayerProviderProps {
  children: ReactNode;
}

export function PlayerProvider({ children }: PlayerProviderProps) {
  const [hostEl] = useState(() => {
    const el = document.createElement('div');
    el.style.position = 'fixed';
    el.style.top = '0px';
    el.style.left = '0px';
    el.style.width = '320px';
    el.style.height = '180px';
    el.style.opacity = '0.01';
    el.style.pointerEvents = 'none';
    el.style.zIndex = '-1';
    if (typeof document !== 'undefined' && document.body) {
      document.body.appendChild(el);
    }
    return el;
  });

  const [track, setTrack] = useState<PlayerTrack | null>(null);
  const [status, setStatus] = useState<PlaybackStatus>('idle');
  const [isPlaying, setIsPlaying] = useState(false);
  const [upNext, setUpNext] = useState<FeedItem[]>([]);
  const [queueLoading, setQueueLoading] = useState(false);
  const [canSkip, setCanSkip] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const videoSurfaceRef = useRef<HTMLDivElement | null>(null);
  const currentVideoUrlRef = useRef<string | null>(null);
  const usingNativeAudioRef = useRef(false);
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

  const syncVideoWithAudio = useCallback(() => {
    const video = videoElRef.current;
    const audio = audioRef.current;
    if (!video || !audio || !currentVideoUrlRef.current) return;
    if (document.hidden) {
      video.pause();
      return;
    }
    if (Math.abs(video.currentTime - audio.currentTime) > 0.45 && Number.isFinite(audio.currentTime)) {
      try {
        video.currentTime = audio.currentTime;
      } catch {}
    }
    if (!audio.paused && video.paused) {
      video.play().catch(() => {});
    } else if (audio.paused && !video.paused) {
      video.pause();
    }
  }, []);

  const attachVideoSurface = useCallback(
    (el: HTMLDivElement | null) => {
      videoSurfaceRef.current = el;
      const video = videoElRef.current;
      if (!video) return;
      if (el) {
        el.innerHTML = '';
        el.appendChild(video);
        if (currentVideoUrlRef.current) {
          if (video.src !== currentVideoUrlRef.current) {
            video.src = currentVideoUrlRef.current;
          }
          syncVideoWithAudio();
        }
      } else {
        video.pause();
        if (video.parentElement) {
          video.parentElement.removeChild(video);
        }
      }
    },
    [syncVideoWithAudio]
  );

  useEffect(() => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.setAttribute('playsinline', 'true');
    video.preload = 'metadata';
    video.style.width = '100%';
    video.style.height = '100%';
    video.style.objectFit = 'contain';
    video.style.backgroundColor = '#000';
    videoElRef.current = video;

    const audio = new Audio();
    audio.preload = 'auto';
    audio.setAttribute('playsinline', 'true');
    audioRef.current = audio;

    const onPlay = () => {
      if (!usingNativeAudioRef.current) return;
      setStatus('ready');
      setIsPlaying(true);
      const current = currentItemRef.current;
      if (current) setSafeMediaMetadata(current);
      setSafePlaybackState('playing');
      syncVideoWithAudio();
    };

    const onPause = () => {
      if (!usingNativeAudioRef.current) return;
      if (document.hidden && !userPausedRef.current) {
        setTimeout(() => {
          audio.play().catch(() => {});
        }, 120);
        return;
      }
      setStatus('ready');
      setIsPlaying(false);
      setSafePlaybackState('paused');
      video.pause();
    };

    const onEnded = () => {
      if (!usingNativeAudioRef.current) return;
      setStatus('ready');
      setIsPlaying(false);
      setSafePlaybackState('paused');
      video.pause();
      playNextRef.current();
    };

    const onTimeUpdate = () => {
      if (!usingNativeAudioRef.current) return;
      updateSafePosition(audio.duration, audio.currentTime);
      syncVideoWithAudio();
    };

    const onVisibility = () => {
      if (document.hidden) {
        video.pause();
      } else {
        syncVideoWithAudio();
      }
    };

    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('timeupdate', onTimeUpdate);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      audio.pause();
      audio.src = '';
      video.pause();
      video.src = '';
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      document.removeEventListener('visibilitychange', onVisibility);
      audioRef.current = null;
      videoElRef.current = null;
    };
  }, [syncVideoWithAudio]);

  useEffect(() => {
    if (document.body && hostEl.parentElement !== document.body) {
      document.body.appendChild(hostEl);
    }
    const timer = setInterval(() => {
      if (usingNativeAudioRef.current) {
        const audio = audioRef.current;
        if (audio && !userPausedRef.current) {
          if (document.hidden && audio.paused && audio.src) {
            audio.play().catch(() => {});
          }
          updateSafePosition(audio.duration, audio.currentTime);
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
  }, [hostEl]);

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
    if (document.body && hostEl.parentElement !== document.body) {
      document.body.appendChild(hostEl);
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

  const playWithYtFallback = useCallback(
    async (item: FeedItem, requestId: number) => {
      usingNativeAudioRef.current = false;
      const readyPlayer = playerRef.current;
      if (readyPlayer) {
        try {
          readyPlayer.loadVideoById(item.id);
          readyPlayer.playVideo();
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
    },
    [ensurePlayerReady]
  );

  const play = useCallback(
    async (item: FeedItem, queue: FeedItem[] = []) => {
      userPausedRef.current = false;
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
      setSafeMediaMetadata(item);
      setSafePlaybackState('playing');

      try {
        playerRef.current?.stopVideo();
      } catch {}
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute('src');
      }
      currentVideoUrlRef.current = null;
      if (videoElRef.current) {
        videoElRef.current.pause();
        videoElRef.current.removeAttribute('src');
      }

      void ensureRelated();

      const links = item.audioUrl
        ? { audioUrl: item.audioUrl, videoUrl: null }
        : await fetchStreamLinks(item.id);
      if (requestId !== requestIdRef.current) return;

      const playableAudio = links.audioUrl || links.videoUrl;
      currentVideoUrlRef.current = links.videoUrl;

      if (videoElRef.current && links.videoUrl) {
        videoElRef.current.src = links.videoUrl;
        if (videoSurfaceRef.current) {
          videoSurfaceRef.current.innerHTML = '';
          videoSurfaceRef.current.appendChild(videoElRef.current);
        }
      }

      if (playableAudio && audioRef.current) {
        try {
          usingNativeAudioRef.current = true;
          audioRef.current.src = playableAudio;
          await audioRef.current.play();
          syncVideoWithAudio();
          return;
        } catch {
          usingNativeAudioRef.current = false;
        }
      }

      await playWithYtFallback(item, requestId);
    },
    [ensureRelated, playWithYtFallback, syncVideoWithAudio, updateUpNext]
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
    if (usingNativeAudioRef.current && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
      syncVideoWithAudio();
      return;
    }
    const player = playerRef.current;
    if (player) {
      try {
        player.seekTo(0, true);
        player.playVideo();
      } catch {}
    }
  }, [play, syncVideoWithAudio]);

  useEffect(() => {
    playNextRef.current = playNext;
  }, [playNext]);

  useEffect(() => {
    stateHandlerRef.current = (state: number) => {
      if (usingNativeAudioRef.current) return;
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
      if (usingNativeAudioRef.current) return;
      const current = currentItemRef.current;
      if (current) failedRef.current.add(current.id);
      updateUpNext();
      setStatus('error');
      setIsPlaying(false);
      setSafePlaybackState('none');
    };
  }, [updateUpNext]);

  const togglePlayPause = useCallback(() => {
    if (usingNativeAudioRef.current && audioRef.current) {
      if (!audioRef.current.paused) {
        userPausedRef.current = true;
        audioRef.current.pause();
      } else {
        userPausedRef.current = false;
        audioRef.current.play().catch(() => {});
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

  const seekBy = useCallback(
    (seconds: number) => {
      if (usingNativeAudioRef.current && audioRef.current) {
        const nextTime = Math.max(0, audioRef.current.currentTime + seconds);
        audioRef.current.currentTime = Number.isFinite(audioRef.current.duration)
          ? Math.min(audioRef.current.duration, nextTime)
          : nextTime;
        syncVideoWithAudio();
        return;
      }
      const player = playerRef.current;
      if (!player) return;
      try {
        const now = player.getCurrentTime();
        player.seekTo(Math.max(0, now + seconds), true);
      } catch {}
    },
    [syncVideoWithAudio]
  );

  useEffect(() => {
    const handlers: [MediaSessionAction, () => void][] = [
      [
        'play',
        () => {
          userPausedRef.current = false;
          if (usingNativeAudioRef.current && audioRef.current) {
            audioRef.current.play().catch(() => {});
          } else {
            playerRef.current?.playVideo();
          }
        },
      ],
      [
        'pause',
        () => {
          userPausedRef.current = true;
          if (usingNativeAudioRef.current && audioRef.current) {
            audioRef.current.pause();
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
    usingNativeAudioRef.current = false;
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
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
    }
    currentVideoUrlRef.current = null;
    if (videoElRef.current) {
      videoElRef.current.pause();
      videoElRef.current.removeAttribute('src');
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

