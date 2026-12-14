import { useCallback, useEffect, useState } from 'react';
import { read, write, STORAGE_KEYS } from '@/lib/localStore';
import { generateSong, type GeneratedSong } from '@/data/studio';

export function useStudioSongs() {
  const [songs, setSongs] = useState<GeneratedSong[]>(() => read<GeneratedSong[]>(STORAGE_KEYS.songs, []));

  useEffect(() => {
    write(STORAGE_KEYS.songs, songs);
  }, [songs]);

  const createSong = useCallback((topic: string, style: string, mood: string): GeneratedSong => {
    const song = generateSong(topic, style, mood);
    setSongs((previous) => [song, ...previous]);
    return song;
  }, []);

  const removeSong = useCallback((id: string) => {
    setSongs((previous) => previous.filter((song) => song.id !== id));
  }, []);

  return { songs, createSong, removeSong };
}
