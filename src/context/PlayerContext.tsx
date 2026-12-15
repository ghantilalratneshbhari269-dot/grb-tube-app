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

interface PlayerProviderProps {
  children: ReactNode;
}

export function PlayerProvider({ children }: PlayerProviderProps) {
  const [hostEl] = useState(() => {
    const el = document.createElement('div');
    el.style.width = '100%';
    el.style.height = '100%';
    el.style.background = '#000';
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

  const attachVideoSurface = useCallback((el: HTMLDivElement | null) => {
    surfaceRef.current = el;
    if (el) {
      el.appendChild(hostEl);
    } else if (hostEl.parentElement) {
      hostEl.parentElement.removeChild(hostEl);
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
      if (bgModeRef.current) {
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
    keepAlive.volume = 0.001;
    keepAliveAudioRef.current = keepAlive;

    const timer = setInterval(() => {
      if (bgModeRef.current && bgAudioRef.current && !bgAudioRef.current.paused) {
        updateMediaPosition(bgAudioRef.current.duration || 0, bgAudioRef.current.currentTime || 0, 1);
      } else if (playerRef.current && isPlaying) {
        try {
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
  }, [isPlaying]);

  useEffect(() => {
    const switchToBackgroundAudio = async () => {
      const player = playerRef.current;
      const audio = bgAudioRef.current;
      const current = currentItemRef.current;
      if (!player || !audio || !current || bgModeRef.current || userPausedRef.current) return;

      let state = -1;
      let currentTime = 0;
      try {
        state = player.getPlayerState();
        currentTime = player.getCurrentTime();
      } catch {
        return;
      }

      if (state === 1 || state === 3 || isPlaying) {
        keepAliveAudioRef.current?.play().catch(() => {});
        let streamUrl = audioUrlCacheRef.current.get(current.id) ?? null;
        if (!streamUrl) {
