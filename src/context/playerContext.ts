import { createContext, useContext } from 'react';
import type { FeedItem, PlayerTrack } from '@/lib/youtube';

export type PlaybackStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface PlayerContextValue {
  track: PlayerTrack | null;
  status: PlaybackStatus;
  isPlaying: boolean;
  canSkip: boolean;
  upNext: FeedItem[];
  queueLoading: boolean;
  play: (item: FeedItem, queue?: FeedItem[]) => void;
  togglePlayPause: () => void;
  playNext: () => void;
  playPrevious: () => void;
  seekBy: (seconds: number) => void;
  close: () => void;
  attachVideoSurface: (el: HTMLDivElement | null) => void;
}

export const PlayerContext = createContext<PlayerContextValue | null>(null);

export function usePlayer(): PlayerContextValue {
  const context = useContext(PlayerContext);
  if (!context) throw new Error('usePlayer must be used within PlayerProvider');
  return context;
}
