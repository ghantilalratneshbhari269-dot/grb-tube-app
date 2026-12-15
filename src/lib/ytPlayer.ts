export interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  stopVideo(): void;
  loadVideoById(videoId: string): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  destroy(): void;
}

export interface YTPlayerEvent {
  data: number;
  target: YTPlayer;
}

interface YTPlayerConfig {
  width?: string | number;
  height?: string | number;
  videoId?: string;
  playerVars?: Record<string, string | number>;
  events?: {
    onReady?: (event: YTPlayerEvent) => void;
    onStateChange?: (event: YTPlayerEvent) => void;
    onError?: (event: YTPlayerEvent) => void;
  };
}

interface YTNamespace {
  Player: new (element: HTMLElement, config: YTPlayerConfig) => YTPlayer;
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;
let keepAliveAudio: HTMLAudioElement | null = null;

function getKeepAliveAudio(): HTMLAudioElement {
  if (!keepAliveAudio) {
    keepAliveAudio = document.createElement('audio');
    keepAliveAudio.loop = true;
    keepAliveAudio.src =
      'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
  }
  return keepAliveAudio;
}

export function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      if (window.YT?.Player) resolve(window.YT);
      else reject(new Error('YouTube API unavailable'));
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = () => reject(new Error('Failed to load YouTube API'));
    document.head.appendChild(script);
  });
  return apiPromise;
}

export function createPlayer(element: HTMLElement, config: YTPlayerConfig): Promise<YTPlayer> {
  return loadYouTubeApi().then(
    (YT) =>
      new Promise<YTPlayer>((resolve, reject) => {
        const events = { ...config.events };
        const onReady = events.onReady;
        const onStateChange = events.onStateChange;

        events.onReady = (event) => {
          onReady?.(event);
          resolve(event.target);
        };

        events.onStateChange = (event) => {
          if (event.data === 1) {
            getKeepAliveAudio().play().catch(() => {});
            if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
          } else if (event.data === 2) {
            if (document.hidden) {
              setTimeout(() => {
                try {
                  event.target.playVideo();
                } catch {}
              }, 150);
              return;
            }
            getKeepAliveAudio().pause();
            if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
          } else if (event.data === 0) {
            getKeepAliveAudio().pause();
            if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
          }
          onStateChange?.(event);
        };

        try {
          void new YT.Player(element, {
            ...config,
            playerVars: {
              origin: 'https://www.youtube.com',
              widget_referrer: 'https://www.youtube.com',
              ...config.playerVars,
            },
            events,
          });
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Failed to create player'));
        }
      })
  );
}
