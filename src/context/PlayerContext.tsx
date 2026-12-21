import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { MediaSession } from '@jofr/capacitor-media-session';
import { createPlayer, type YTPlayer } from '@/lib/ytPlayer';
import { fetchStreamLinks, searchVideos, thumbnailUrl, type FeedItem, type PlayerTrack } from '@/lib/youtube';
import { PlayerContext, type PlaybackStatus, type PlayerContextValue } from '@/context/playerContext';

const RELATED_THRESHOLD = 5;    // जब सिर्फ़ 5 गाने बचें, तभी नया बैच ढूँढेगा
const RELATED_FETCH_LIMIT = 40; // एक ही बार में 40 नए गाने प्लेलिस्ट में जोड़ लेगा
const SEEK_SECONDS = 10;
const MAX_CACHE_ITEMS = 40;
const SILENT_UNLOCK_WAV =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

const SAFE_LOCAL_ARTWORK = [
  {
    src: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    sizes: '96x96',
    type: 'image/png',
  },
];

const BHOJPURI_KEYWORDS =
  /(bhojpuri|भोजपुरी|pawan singh|पवन सिंह|khesari|खेसारी|shilpi raj|शिल्पी राज|neelkamal|नीलकमल|arvind akela|kallu|कल्लू|pramod premi|प्रमोद प्रेमी|rites[h]? pandey|रितेश पांडे|dinesh lal|nirahua|निरहुआ|ant[a]?ra singh|अंतरा सिंह|samar singh|समर सिंह|tuntun yadav|टुनटुन यादव|gunjan singh|गुंजन सिंह|ankush raja|अंकुश राजा|magahi|मगही|maithili|मैथिली|wave music|aadishakti|worldwide records bhojpuri|saregama hum bhojpuri|team films bhojpuri|annapurna films|vr music|sur music)/i;

const SONG_KEYWORDS =
  /(song|gaana|music|dj|remix|lyrical|official video|audio|jukebox|singer|bhojpuri|bollywood|arijit|jubin|pawan singh|khesari|shilpi raj|neelkamal|t-series|wave music|saregama|गीत|गाना|म्यूजिक|डीजे|रीमिक्स)/i;

function detectContentType(item: FeedItem): 'song' | 'video' {
  const combined = `${item.title} ${item.channel}`;
  return SONG_KEYWORDS.test(combined) ? 'song' : 'video';
}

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
  const safePos = Math.min(Math.max(0, position), duration);
  try {
    if ('mediaSession' in navigator && typeof navigator.mediaSession.setPositionState === 'function') {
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
  const type = detectContentType(item);
  if (type === 'song') {
    const lang = detectSongLanguage(item);
    if (lang === 'bhojpuri') {
      const bhojpuriMix = [
        'New Bhojpuri Hit Songs 2026',
        'Latest Bhojpuri Trending Songs',
        'Superhit Bhojpuri Songs Collection',
      ];
      return bhojpuriMix[Math.floor(Math.random() * bhojpuriMix.length)];
    }
    const hindiMix = [
      'New Hindi Bollywood Songs 2026',
      'Latest Hindi Trending Songs',
      'Superhit Hindi Songs Collection',
    ];
    return hindiMix[Math.floor(Math.random() * hindiMix.length)];
  }
  return item.channel || 'Trending India videos 2026';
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

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const preloadAudioRef = useRef<HTMLAudioElement | null>(null);
  const preloadedIdRef = useRef<string | null>(null);
  const preloadingRef = useRef<string | null>(null);
  const streamCacheRef = useRef>(new Map());

  const usingNativeAudioRef = useRef(false);
  const streamReadyRef = useRef(false);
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
  const autoAdvanceLockRef = useRef<string | null>(null);
  const stateHandlerRef = useRef<(state: number) => void>(() => undefined);
  const errorHandlerRef = useRef<() => void>(() => undefined);
  const playNextRef = useRef<() => void>(() => undefined);

  const saveStreamToCache = useCallback((id: string, url: string) => {
    const cache = streamCacheRef.current;
    if (cache.has(id)) cache.delete(id);
    cache.set(id, url);
    if (cache.size > MAX_CACHE_ITEMS) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey) cache.delete(oldestKey);
    }
  }, []);

  const prefetchNextAudio = useCallback(async (nextItem: FeedItem | undefined) => {
    if (!nextItem || window.__GRB_VIDEO_MODE__) return;
    if (preloadedIdRef.current === nextItem.id || preloadingRef.current === nextItem.id) return;

    preloadingRef.current = nextItem.id;
    try {
      let url = nextItem.audioUrl || streamCacheRef.current.get(nextItem.id) || null;
      if (!url) {
        const links = await fetchStreamLinks(nextItem.id);
        if (links.audioUrl) {
          url = links.audioUrl;
          saveStreamToCache(nextItem.id, url);
        }
      }
      if (url && preloadAudioRef.current) {
        const pre = preloadAudioRef.current;
        if (pre.src !== url) {
          pre.src = url;
          pre.preload = 'auto';
          pre.load();
        }
        preloadedIdRef.current = nextItem.id;
      }
    } catch {} finally {
      if (preloadingRef.current === nextItem.id) {
        preloadingRef.current = null;
      }
    }
  }, [saveStreamToCache]);

  const stopHiddenYtPlayer = useCallback(() => {
    try {
      playerRef.current?.stopVideo();
    } catch {}
  }, []);

  const triggerAutoNextOnce = useCallback(() => {
    const currentId = currentItemRef.current?.id;
    if (!currentId) return;
    if (autoAdvanceLockRef.current === currentId) return;
    autoAdvanceLockRef.current = currentId;
    playNextRef.current();
  }, []);

  const attachVideoSurface = useCallback((_el: HTMLDivElement | null) => {
    parkHostInBackground(hostEl);
  }, [hostEl]);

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

  const startBackgroundAudioNow = useCallback(() => {
    window.__GRB_VIDEO_MODE__ = false;
    userPausedRef.current = false;
    const current = currentItemRef.current;
    if (!current) return;

    const audio = audioRef.current;
    if (usingNativeAudioRef.current && streamReadyRef.current && audio && audio.src) {
      stopHiddenYtPlayer();
      audio.muted = false;
      audio.volume = 1;
      audio.play().catch(() => {
        usingNativeAudioRef.current = false;
        void ensurePlayerReady()
          .then((player) => {
            if (window.__GRB_VIDEO_MODE__) return;
            try {
              player.unMute?.();
              player.loadVideoById(current.id);
              player.playVideo();
            } catch {}
          })
          .catch(() => {});
      });
      return;
    }

    if (audio && !audio.paused) audio.pause();
    void ensurePlayerReady()
      .then((player) => {
        if (window.__GRB_VIDEO_MODE__) return;
        try {
          player.unMute?.();
          player.loadVideoById(current.id);
          player.playVideo();
        } catch {}
      })
      .catch(() => {});
  }, [ensurePlayerReady, stopHiddenYtPlayer]);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.setAttribute('playsinline', 'true');
    audioRef.current = audio;

    const preAudio = new Audio();
    preAudio.preload = 'auto';
    preAudio.setAttribute('playsinline', 'true');
    preloadAudioRef.current = preAudio;

    const onPlay = () => {
      if (!usingNativeAudioRef.current || !streamReadyRef.current) return;
      if (window.__GRB_VIDEO_MODE__) {
        audio.pause();
        return;
      }
      stopHiddenYtPlayer();
      audio.muted = false;
      audio.volume = 1;
      setStatus('ready');
      setIsPlaying(true);
      const current = currentItemRef.current;
      if (current) setSafeMediaMetadata(current);
      setSafePlaybackState('playing');
      updateSafePosition(audio.duration, audio.currentTime);
    };

    const onPause = () => {
      if (!usingNativeAudioRef.current || !streamReadyRef.current) return;
      if (document.hidden && !userPausedRef.current && !window.__GRB_VIDEO_MODE__) {
        audio.muted = false;
        audio.play().catch(() => {});
        return;
      }
      setStatus('ready');
      setIsPlaying(false);
      setSafePlaybackState('paused');
      updateSafePosition(audio.duration, audio.currentTime);
    };

    const onEnded = () => {
      if (!usingNativeAudioRef.current || !streamReadyRef.current) return;
      setStatus('ready');
      setIsPlaying(false);
      setSafePlaybackState('paused');
      triggerAutoNextOnce();
    };

    const onTimeUpdate = () => {
      if (!usingNativeAudioRef.current || !streamReadyRef.current) return;
      updateSafePosition(audio.duration, audio.currentTime);

      if (audio.currentTime > 5 && upNextRef.current[0]) {
        void prefetchNextAudio(upNextRef.current[0]);
      }

      if (
        Number.isFinite(audio.duration) &&
        audio.duration > 5 &&
        audio.currentTime >= audio.duration - 0.8 &&
        !userPausedRef.current
      ) {
        triggerAutoNextOnce();
      }
    };

    const onLoadedMetadata = () => {
      if (!usingNativeAudioRef.current || !streamReadyRef.current) return;
      updateSafePosition(audio.duration, audio.currentTime);
    };

    const onVisibilityChange = () => {
      if (document.hidden && currentItemRef.current && !userPausedRef.current) {
        startBackgroundAudioNow();
      }
    };

    const onForceAudio = () => {
      if (currentItemRef.current) {
        startBackgroundAudioNow();
      }
    };

    const onAppForeground = () => {
      if (currentItemRef.current && !userPausedRef.current) {
        window.dispatchEvent(new Event('grb-switch-to-video'));
      }
    };

    const onPauseAudioOnly = () => {
      if (audioRef.current) audioRef.current.pause();
      stopHiddenYtPlayer();
    };

    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('grb-force-audio', onForceAudio);
    window.addEventListener('grb-power-lock', onForceAudio);
    window.addEventListener('grb-app-fg', onAppForeground);
    window.addEventListener('grb-pause-audio-only', onPauseAudioOnly);

    return () => {
      audio.pause();
      audio.removeAttribute('src');
      preAudio.pause();
      preAudio.removeAttribute('src');
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('grb-force-audio', onForceAudio);
      window.removeEventListener('grb-power-lock', onForceAudio);
      window.removeEventListener('grb-app-fg', onAppForeground);
      window.removeEventListener('grb-pause-audio-only', onPauseAudioOnly);
      audioRef.current = null;
      preloadAudioRef.current = null;
    };
  }, [prefetchNextAudio, startBackgroundAudioNow, stopHiddenYtPlayer, triggerAutoNextOnce]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (window.__GRB_VIDEO_MODE__) {
        if (audioRef.current && !audioRef.current.paused) audioRef.current.pause();
        stopHiddenYtPlayer();
        return;
      }

      if (usingNativeAudioRef.current && streamReadyRef.current) {
        stopHiddenYtPlayer();
        const audio = audioRef.current;
        if (audio && !userPausedRef.current) {
          if (
            Number.isFinite(audio.duration) &&
            audio.duration > 5 &&
            audio.currentTime >= audio.duration - 0.8
          ) {
            triggerAutoNextOnce();
            return;
          }
          if (document.hidden && audio.paused && audio.src) {
            audio.muted = false;
            audio.play().catch(() => {});
          }
          updateSafePosition(audio.duration, audio.currentTime);
        }
        return;
      }

      if (playerRef.current && !userPausedRef.current) {
        if (audioRef.current && !audioRef.current.paused) audioRef.current.pause();
        try {
          const state = playerRef.current.getPlayerState();
          const dur = playerRef.current.getDuration();
          const cur = playerRef.current.getCurrentTime();
          if (state === 0 || (Number.isFinite(dur) && dur > 5 && cur >= dur - 0.8)) {
            triggerAutoNextOnce();
            return;
          }
          if (document.hidden && state !== 1 && state !== 3) {
            playerRef.current.playVideo();
          }
          updateSafePosition(dur, cur);
        } catch {}
      }
    }, 500);

    return () => {
      window.clearInterval(timer);
      stopHiddenYtPlayer();
      try {
        playerRef.current?.destroy();
      } catch {}
    };
  }, [stopHiddenYtPlayer, triggerAutoNextOnce]);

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
    const filtered = candidates.filter((item) => !failedRef.current.has(item.id));
    upNextRef.current = filtered;
    setUpNext(filtered);
    setCanSkip(index > 0 || filtered.length > 0);
  }, []);

  const ensureRelated = useCallback(async (force = false): Promise<void> => {
    const current = currentItemRef.current;
    if (!current || fetchingRef.current) return;
    // अगर प्लेलिस्ट में पहले से 5 या ज़्यादा गाने बचे हैं, तो दोबारा खोजने की कोई ज़रूरत नहीं
    if (!force && upNextRef.current.length >= RELATED_THRESHOLD) return;
    fetchingRef.current = true;
    setQueueLoading(true);
    const targetType = detectContentType(current);
    const targetLang = targetType === 'song' ? detectSongLanguage(current) : null;

    try {
      const videos = await searchVideos(relatedQueryFor(current));
      if (currentItemRef.current !== current) return;

      const known = new Set<string>();
      for (const item of queueRef.current) known.add(item.id);
      for (const id of playedRef.current) known.add(id);
      for (const id of failedRef.current) known.add(id);

      const currentWords = current.title
        .toLowerCase()
        .replace(/[#|()[\]-]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 3);

      const uniqueFresh = videos.filter((item) => {
        if (known.has(item.id)) return false;
        const t = item.title.toLowerCase();
        // अगर नीचे आने वाले गाने में अभी चल रहे गाने के 2 या उससे ज़्यादा मुख्य शब्द हों तो उसे हटा दो
        const matchCount = currentWords.filter((w) => t.includes(w)).length;
        if (currentWords.length >= 2 && matchCount >= 2) return false;
        return true;
      });

      const strictMatched = uniqueFresh.filter((item) => {
        if (targetType === 'song') {
          return detectContentType(item) === 'song' && detectSongLanguage(item) === targetLang;
        }
        return true;
      });

      const finalMatched = (strictMatched.length >= 3 ? strictMatched : uniqueFresh).slice(0, RELATED_FETCH_LIMIT);

      if (finalMatched.length > 0) {
        queueRef.current = [...queueRef.current, ...finalMatched];
        updateUpNext();
        if (!window.__GRB_VIDEO_MODE__ && upNextRef.current[0]) {
          void prefetchNextAudio(upNextRef.current[0]);
        }
      }
    } catch {} finally {
      fetchingRef.current = false;
      setQueueLoading(false);
    }
  }, [prefetchNextAudio, updateUpNext]);

  const playWithYtFallback = useCallback(
    async (item: FeedItem, requestId: number) => {
      if (window.__GRB_VIDEO_MODE__) return;
      usingNativeAudioRef.current = false;
      streamReadyRef.current = false;
      const readyPlayer = playerRef.current;
      if (readyPlayer) {
        try {
          readyPlayer.unMute?.();
          readyPlayer.loadVideoById(item.id);
          readyPlayer.playVideo();
          return;
        } catch {
          playerRef.current = null;
        }
      }

      try {
        const player = await ensurePlayerReady();
        if (requestId !== requestIdRef.current || window.__GRB_VIDEO_MODE__) return;
        player.unMute?.();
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
      streamReadyRef.current = false;
      autoAdvanceLockRef.current = null;
      const requestId = ++requestIdRef.current;

      const base = queue.length > 0 ? queue : queueRef.current;
      const withItem = base.some((entry) => entry.id === item.id) ? base : [item, ...base];
      queueRef.current = withItem;
      currentItemRef.current = item;
      playedRef.current.add(item.id);
      updateUpNext();

      setTrack({ id: item.id, title: item.title, channel: item.channel, thumbnail: thumbnailUrl(item.id) });
      setStatus('loading');
      setIsPlaying(true);
      setSafeMediaMetadata(item);
      setSafePlaybackState('playing');

      stopHiddenYtPlayer();

      const cachedUrl = item.audioUrl || streamCacheRef.current.get(item.id) || null;

      if (audioRef.current) {
        audioRef.current.pause();
        if (!cachedUrl) {
          audioRef.current.muted = true;
          audioRef.current.src = SILENT_UNLOCK_WAV;
          void audioRef.current.play().catch(() => {});
        }
      }

      // हर गाने पर ज़बरदस्ती सर्च नहीं करेगा — सिर्फ़ तब सर्च करेगा जब लिस्ट में 5 से कम गाने बचें
      void ensureRelated(false);

      if (window.__GRB_VIDEO_MODE__ && !document.hidden) {
        setStatus('ready');
        setIsPlaying(true);
        return;
      }

      let audioUrl = cachedUrl;
      if (!audioUrl) {
        const links = await fetchStreamLinks(item.id);
        if (requestId !== requestIdRef.current || window.__GRB_VIDEO_MODE__) return;
        if (links.audioUrl) {
          audioUrl = links.audioUrl;
          saveStreamToCache(item.id, audioUrl);
        }
      }

      if (audioUrl && audioRef.current) {
        try {
          usingNativeAudioRef.current = true;
          streamReadyRef.current = true;
          audioRef.current.pause();
          audioRef.current.src = audioUrl;
          audioRef.current.load();
          audioRef.current.muted = false;
          audioRef.current.volume = 1;
          await audioRef.current.play();
          if (requestId !== requestIdRef.current || window.__GRB_VIDEO_MODE__) {
            audioRef.current.pause();
            return;
          }
          setStatus('ready');
          setIsPlaying(true);
          setSafePlaybackState('playing');
          updateSafePosition(audioRef.current.duration, audioRef.current.currentTime);
          if (upNextRef.current[0]) {
            void prefetchNextAudio(upNextRef.current[0]);
          }
          return;
        } catch {
          usingNativeAudioRef.current = false;
          streamReadyRef.current = false;
        }
      }

      await playWithYtFallback(item, requestId);
    },
    [ensureRelated, playWithYtFallback, prefetchNextAudio, saveStreamToCache, stopHiddenYtPlayer, updateUpNext]
  );

  useEffect(() => {
    void ensurePlayerReady().catch(() => undefined);
  }, [ensurePlayerReady]);

  const playNext = useCallback(() => {
    userPausedRef.current = false;
    setIsPlaying(true);
    setSafePlaybackState('playing');
    const requestId = requestIdRef.current;
    const next = upNextRef.current[0];
    if (next) {
      void play(next, queueRef.current);
      return;
    }
    void ensureRelated(true).then(() => {
      if (requestIdRef.current !== requestId) return;
      const fresh = upNextRef.current[0];
      if (fresh) void play(fresh, queueRef.current);
    });
  }, [ensureRelated, play]);

  const playPrevious = useCallback(() => {
    userPausedRef.current = false;
    autoAdvanceLockRef.current = null;
    setIsPlaying(true);
    setSafePlaybackState('playing');
    const current = currentItemRef.current;
    if (!current) return;
    const queue = queueRef.current;
    const index = queue.findIndex((item) => item.id === current.id);
    if (index > 0) {
      void play(queue[index - 1], queue);
      return;
    }
    if (usingNativeAudioRef.current && streamReadyRef.current && audioRef.current) {
      audioRef.current.currentTime = 0;
      updateSafePosition(audioRef.current.duration, 0);
      if (!window.__GRB_VIDEO_MODE__) audioRef.current.play().catch(() => {});
      return;
    }
    const player = playerRef.current;
    if (player && !window.__GRB_VIDEO_MODE__) {
      try {
        player.seekTo(0, true);
        updateSafePosition(player.getDuration(), 0);
        player.playVideo();
      } catch {}
    }
  }, [play]);

  useEffect(() => {
    playNextRef.current = playNext;
  }, [playNext]);

  useEffect(() => {
    stateHandlerRef.current = (state: number) => {
      if (window.__GRB_VIDEO_MODE__ || usingNativeAudioRef.current) return;
      if (state === 0) {
        setStatus('ready');
        setIsPlaying(false);
        setSafePlaybackState('paused');
        triggerAutoNextOnce();
      } else if (state === 1) {
        setStatus('ready');
        setIsPlaying(true);
        const current = currentItemRef.current;
        if (current) setSafeMediaMetadata(current);
        setSafePlaybackState('playing');
        try {
          if (playerRef.current) {
            updateSafePosition(playerRef.current.getDuration(), playerRef.current.getCurrentTime());
          }
        } catch {}
      } else if (state === 2) {
        if (document.hidden && !userPausedRef.current) {
          try {
            playerRef.current?.playVideo();
          } catch {}
          return;
        }
        setStatus('ready');
        setIsPlaying(false);
        setSafePlaybackState('paused');
      } else if (state === 5) {
        setStatus('ready');
        setIsPlaying(false);
        setSafePlaybackState('paused');
      }
    };
  }, [triggerAutoNextOnce]);

  useEffect(() => {
    errorHandlerRef.current = () => {
      if (usingNativeAudioRef.current || window.__GRB_VIDEO_MODE__) return;
      const current = currentItemRef.current;
      if (current) failedRef.current.add(current.id);
      updateUpNext();
      setStatus('error');
      setIsPlaying(false);
      setSafePlaybackState('none');
    };
  }, [updateUpNext]);

  const togglePlayPause = useCallback(() => {
    if (window.__GRB_VIDEO_MODE__) {
      if (isPlaying) {
        userPausedRef.current = true;
        window.dispatchEvent(new Event('grb-video-pause'));
        setIsPlaying(false);
        setSafePlaybackState('paused');
      } else {
        userPausedRef.current = false;
        window.dispatchEvent(new Event('grb-video-play'));
        setIsPlaying(true);
        setSafePlaybackState('playing');
      }
      return;
    }

    if (usingNativeAudioRef.current && streamReadyRef.current && audioRef.current) {
      if (!audioRef.current.paused) {
        userPausedRef.current = true;
        audioRef.current.pause();
      } else {
        userPausedRef.current = false;
        audioRef.current.muted = false;
        audioRef.current.play().catch(() => {});
      }
      return;
    }
    const player = playerRef.current;
    if (!player) return;
    let state = -1;
    try {
      state = player.getPlayerState();
    } catch {
      return;
    }
    if (state === 1 || state === 3) {
      userPausedRef.current = true;
      player.pauseVideo();
    } else {
      userPausedRef.current = false;
      player.playVideo();
    }
  }, [isPlaying]);

  const seekBy = useCallback((seconds: number) => {
    if (window.__GRB_VIDEO_MODE__) {
      window.dispatchEvent(new CustomEvent('grb-video-seek-by', { detail: { seconds } }));
      return;
    }
    if (usingNativeAudioRef.current && streamReadyRef.current && audioRef.current) {
      const nextTime = Math.max(0, audioRef.current.currentTime + seconds);
      const clamped = Number.isFinite(audioRef.current.duration)
        ? Math.min(audioRef.current.duration, nextTime)
        : nextTime;
      audioRef.current.currentTime = clamped;
      updateSafePosition(audioRef.current.duration, clamped);
      return;
    }
    const player = playerRef.current;
    if (!player) return;
    try {
      const now = player.getCurrentTime();
      const target = Math.max(0, now + seconds);
      player.seekTo(target, true);
      updateSafePosition(player.getDuration(), target);
    } catch {}
  }, []);

  const seekTo = useCallback((targetSeconds: number) => {
    if (!Number.isFinite(targetSeconds) || targetSeconds < 0) return;
    if (window.__GRB_VIDEO_MODE__) {
      window.dispatchEvent(new CustomEvent('grb-video-seek-to', { detail: { time: targetSeconds } }));
      return;
    }
    if (usingNativeAudioRef.current && streamReadyRef.current && audioRef.current) {
      const clamped = Number.isFinite(audioRef.current.duration)
        ? Math.min(audioRef.current.duration, targetSeconds)
        : targetSeconds;
      audioRef.current.currentTime = clamped;
      updateSafePosition(audioRef.current.duration, clamped);
      return;
    }
    const player = playerRef.current;
    if (!player) return;
    try {
      player.seekTo(targetSeconds, true);
      updateSafePosition(player.getDuration(), targetSeconds);
    } catch {}
  }, []);

  useEffect(() => {
    const extractSeekTime = (details?: MediaSessionActionDetails): number | null => {
      if (!details) return null;
      const anyDetails = details as unknown as { seekTime?: number; position?: number };
      if (typeof anyDetails.seekTime === 'number' && Number.isFinite(anyDetails.seekTime)) {
        return anyDetails.seekTime;
      }
      if (typeof anyDetails.position === 'number' && Number.isFinite(anyDetails.position)) {
        return anyDetails.position;
      }
      return null;
    };

    const handlers: [MediaSessionAction, (details?: MediaSessionActionDetails) => void][] = [
      [
        'play',
        () => {
          userPausedRef.current = false;
          if (!document.hidden) {
            window.dispatchEvent(new Event('grb-switch-to-video'));
            setIsPlaying(true);
            setSafePlaybackState('playing');
          } else {
            startBackgroundAudioNow();
          }
        },
      ],
      [
        'pause',
        () => {
          userPausedRef.current = true;
          if (audioRef.current) audioRef.current.pause();
          stopHiddenYtPlayer();
          window.dispatchEvent(new Event('grb-video-pause'));
          setIsPlaying(false);
          setSafePlaybackState('paused');
        },
      ],
      ['previoustrack', playPrevious],
      ['nexttrack', playNext],
      ['seekbackward', () => seekBy(-SEEK_SECONDS)],
      ['seekforward', () => seekBy(SEEK_SECONDS)],
      [
        'seekto',
        (details?: MediaSessionActionDetails) => {
          const target = extractSeekTime(details);
          if (target !== null) {
            seekTo(target);
          }
        },
      ],
    ];

    for (const [action, handler] of handlers) {
      try {
        if ('mediaSession' in navigator) {
          navigator.mediaSession.setActionHandler(action, handler);
        }
      } catch {}
      try {
        MediaSession.setActionHandler({ action }, (details) => {
          handler(details as MediaSessionActionDetails | undefined);
        }).catch(() => {});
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
  }, [playNext, playPrevious, seekBy, seekTo, startBackgroundAudioNow, stopHiddenYtPlayer]);

  const close = useCallback(() => {
    userPausedRef.current = true;
    usingNativeAudioRef.current = false;
    streamReadyRef.current = false;
    autoAdvanceLockRef.current = null;
    preloadedIdRef.current = null;
    preloadingRef.current = null;
    window.__GRB_VIDEO_MODE__ = false;
    window.dispatchEvent(new Event('grb-video-pause'));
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
    if (preloadAudioRef.current) {
      preloadAudioRef.current.pause();
      preloadAudioRef.current.removeAttribute('src');
    }
    stopHiddenYtPlayer();
  }, [stopHiddenYtPlayer]);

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
    [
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
    ]
  );

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}
