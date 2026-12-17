export interface Story {
  id: string;
  label: string;
  image: string;
}

export interface GramComment {
  id: string;
  author: string;
  text: string;
}

export type PostKind = 'studio' | 'concert' | 'reel' | 'user';

export type MediaKind = 'video' | 'image' | 'audio';

export interface GramPost {
  id: string;
  kind: PostKind;
  author: string;
  location: string;
  avatar: string;
  mediaKind: MediaKind;
  mediaUrl: string;
  poster: string | null;
  caption: string;
  likes: number;
  comments: GramComment[];
  createdAt: string;
}

export interface GramUserProfile {
  name: string;
  handle: string;
  bio: string;
  avatar: string;
}

export const DEFAULT_USER_PROFILE: GramUserProfile = {
  name: 'आप',
  handle: 'grb_user',
  bio: 'GRB Gram • Official Creator',
  avatar: '',
};

const PROFILE_STORAGE_KEY = 'grb_user_profile_v1';

export function loadUserProfile(): GramUserProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return DEFAULT_USER_PROFILE;
    const parsed = JSON.parse(raw);
    return {
      name: typeof parsed?.name === 'string' && parsed.name.trim() ? parsed.name.trim() : DEFAULT_USER_PROFILE.name,
      handle: typeof parsed?.handle === 'string' && parsed.handle.trim() ? parsed.handle.trim() : DEFAULT_USER_PROFILE.handle,
      bio: typeof parsed?.bio === 'string' ? parsed.bio : DEFAULT_USER_PROFILE.bio,
      avatar: typeof parsed?.avatar === 'string' ? parsed.avatar : '',
    };
  } catch {
    return DEFAULT_USER_PROFILE;
  }
}

export function saveUserProfile(profile: GramUserProfile): void {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}

// सारा डमी डेटा हटा दिया गया है — अब केवल यूज़र की असली पोस्ट और स्टोरीज दिखेंगी
export const STORIES: Story[] = [];
export const SEED_POSTS: GramPost[] = [];

export const CURRENT_USER = DEFAULT_USER_PROFILE;
