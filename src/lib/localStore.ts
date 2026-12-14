function read<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage may be full or unavailable; the app still works in-memory.
  }
}

export const STORAGE_KEYS = {
  songs: 'grb.studio.songs',
  posts: 'grb.gram.posts',
  likes: 'grb.gram.likes',
  comments: 'grb.gram.comments',
  follows: 'grb.gram.follows',
} as const;

export { read, write };
