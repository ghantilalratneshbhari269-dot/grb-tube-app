import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { MediaSession } from '@jofr/capacitor-media-session';
import { fetchDirectAudioUrl, searchVideos, thumbnailUrl, type FeedItem, type PlayerTrack } from '@/lib/youtube';
import { PlayerContext, type PlaybackStatus, type PlayerContextValue } from '@/context/playerContext';

const RELATED_THRESHOLD = 3;
const RELATED_FETCH_LIMIT = 5;
const SEEK_SECONDS = 10;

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

interface PlayerProviderProps {
  children: ReactNode;
}

export function PlayerProvider({ children }: PlayerProviderProps) {
  const [track, setTrack] = useState<PlayerTrack | null>(null);
  const [status, setStatus] = useState<PlaybackStatus>('idle');
  const [isPlaying, setIsPlaying] = useState(false);
  const [upNext, setUpNext] = useState<FeedItem[]>([]);
  const [queueLoading, setQueueLoading] = useState(false);
  const [canSkip, setCanSkip] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlCacheRef = useRef>(new Map());
  const requestIdRef = useRef(0);
  const queueRef = useRef<FeedItem[]>([]);
  const currentItemRef = useRef<FeedItem | null>(null);
  const upNextRef = useRef<FeedItem[]>([]);
  const playedRef = useRef<Set<string>>(new Set());
  const failedRef = useRef<Set<string>>(new Set());
  const fetchingRef = useRef(false);
  const playNextRef = useRef<() => void>(() => undefined);

  const attachVideoSurface = useCallback((_el: HTMLDivElement | null) => {
    // Direct MP3 mode: visual artwork is rendered directly in FullscreenPlayer.
  }, []);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.setAttribute('playsinline', 'true');

    audio.onplaying = () => {
      setStatus('ready');
      setIsPlaying(true);
      const current = currentItemRef.current;
      if (current) setMediaSessionMetadata(current);
      setMediaSessionPlaybackState('playing');
    };

    audio.onpause = () => {
      setIsPlaying(false);
      setMediaSessionPlaybackState('paused');
    };

    audio.onwaiting = () => {
      setStatus('loading');
    };

    audio.onended = () => {
      setIsPlaying(false);
      setMediaSessionPlaybackState('paused');
      playNextRef.current();
    };

    audio.onerror = () => {
      const current = currentItemRef.current;
      if (current) failedRef.current.add(current.id);
      setStatus('error');
      setIsPlaying(false);
      setMediaSessionPlaybackState('none');
    };

    audioRef.current = audio;

    const timer = setInterval(() => {
      if (audioRef.current && !audioRef.current.paused) {
        updateMediaPosition(audioRef.current.duration || 0, audioRef.current.currentTime || 0, 1);
      }
    }, 1000);

    return () => {
      clearInterval(timer);
      audio.pause();
      audio.src = '';
    };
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

  const play = useCallback(
    async (item: FeedItem, queue: FeedItem[] = []) => {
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

      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.removeAttribute('src');
      }

      void ensureRelated();

      let streamUrl = item.audioUrl ?? audioUrlCacheRef.current.get(item.id) ?? null;
      if (!streamUrl) {
        streamUrl = await fetchDirectAudioUrl(item.id);
      }

      if (requestId !== requestIdRef.current) return;

      if (!streamUrl || !audio) {
        failedRef.current.add(item.id);
        updateUpNext();
        setStatus('error');
        setIsPlaying(false);
        setMediaSessionPlaybackState('none');
        return;
      }

      audioUrlCacheRef.current.set(item.id, streamUrl);
      audio.src = streamUrl;
      audio.volume = 1;

      try {
        await audio.play();
      } catch {
        if (requestId === requestIdRef.current) {
          setStatus('error');
          setIsPlaying(false);
          setMediaSessionPlaybackState('none');
        }
      }
    },
    [ensureRelated, updateUpNext]
  );

  const playNext = useCallback(() => {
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
    const current = currentItemRef.current;
    if (!current) return;
    const queue = queueRef.current;
    const index = queue.findIndex((item) => item.id === current.id);
    if (index > 0) {
      void play(queue[index - 1], queue);
      return;
    }
    const audio = audioRef.current;
    if (audio) {
      audio.currentTime = 0;
      audio.play().catch(() => {});
    }
  }, [play]);

  useEffect(() => {
    playNextRef.current = playNext;
  }, [playNext]);

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, []);

  const seekBy = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.currentTime)) return;
    audio.currentTime = Math.max(0, audio.currentTime + seconds);
  }, []);

  useEffect(() => {
    const handlers: [MediaSessionAction, () => void][] = [
      ['play', () => audioRef.current?.play().catch(() => {})],
      ['pause', () => audioRef.current?.pause()],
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
    requestIdRef.current++;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
    }
    queueRef.current = [];
    currentItemRef.current = null;
    upNextRef.current = [];
    playedRef.current = new Set();
    setUpNext([]);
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
