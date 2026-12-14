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

const px = (id: string) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&h=650&w=940`;
const sample = (name: string, folder: string, file: string) => `https://test-videos.co.uk/vids/${name}/mp4/h264/${folder}/${file}`;

export const STORIES: Story[] = [
  { id: 'own', label: 'Your Story', image: px('35566987') },
  { id: 'official', label: 'GRB Official', image: px('6201175') },
  { id: 'studio', label: 'Studio Live', image: px('10408397') },
  { id: 'folk', label: 'Folk Thumka', image: px('40268447') },
];

export const CURRENT_USER = {
  name: 'आप',
  handle: 'grb_fan_user',
  avatar: STORIES[0].image,
};

export const SEED_POSTS: GramPost[] = [
  {
    id: 'p1',
    kind: 'studio',
    author: 'grb_official_music',
    location: 'Kapurthala Studio',
    avatar: px('6201175'),
    mediaKind: 'video',
    mediaUrl: sample('bigbuckbunny', '360', 'Big_Buck_Bunny_360_10s_1MB.mp4'),
    poster: px('7086732'),
    caption: 'वोकल रिकॉर्डिंग का आज का सेशन। नया ट्रैक जल्द GRB Tube पर।',
    likes: 4820,
    comments: [
      { id: 'c1', author: 'bhojpuri_fan', text: 'बहुत बढ़िया! कब आएगा?' },
      { id: 'c2', author: 'beat_lover', text: 'आवाज़ क्या कमाल है' },
    ],
    createdAt: '2026-12-10T10:00:00.000Z',
  },
  {
    id: 'p2',
    kind: 'concert',
    author: 'stage_live_grb',
    location: 'Live Stage Show',
    avatar: px('10408397'),
    mediaKind: 'video',
    mediaUrl: sample('sintel', '360', 'Sintel_360_10s_1MB.mp4'),
    poster: px('2247677'),
    caption: 'स्टेज पर धमाकेदार माहौल। आप सभी के प्यार के लिए धन्यवाद।',
    likes: 8190,
    comments: [{ id: 'c3', author: 'desi_crowd', text: 'क्या एनर्जी थी!' }],
    createdAt: '2026-12-09T18:30:00.000Z',
  },
  {
    id: 'p3',
    kind: 'reel',
    author: 'dj_night_official',
    location: 'Club Reel',
    avatar: px('35566987'),
    mediaKind: 'video',
    mediaUrl: sample('jellyfish', '360', 'Jellyfish_360_10s_1MB.mp4'),
    poster: px('2240772'),
    caption: 'DJ रीमिक्स बास की एक झलक। पूरा गाना GRB Tube पर।',
    likes: 3150,
    comments: [],
    createdAt: '2026-12-09T12:00:00.000Z',
  },
  {
    id: 'p4',
    kind: 'studio',
    author: 'grb_official_music',
    location: 'Mixing Desk',
    avatar: px('6201175'),
    mediaKind: 'audio',
    mediaUrl: 'https://cdn.pixabay.com/download/audio/2022/03/15/audio_c8c8a73467.mp3?filename=lofi-study-112191.mp3',
    poster: px('7450049'),
    caption: 'मिक्सिंग के दौरान हर बीट पर ध्यान। प्रीव्यू सुनें।',
    likes: 2430,
    comments: [{ id: 'c4', author: 'sound_engineer', text: 'माइक सेटअप शानदार है' }],
    createdAt: '2026-12-08T09:15:00.000Z',
  },
  {
    id: 'p5',
    kind: 'concert',
    author: 'folk_thumka_live',
    location: 'Open Air Concert',
    avatar: px('40268447'),
    mediaKind: 'image',
    mediaUrl: px('15324093'),
    poster: null,
    caption: 'गाँव के मेले में लाइव थुमका की शाम।',
    likes: 6040,
    comments: [],
    createdAt: '2026-12-07T20:00:00.000Z',
  },
  {
    id: 'p6',
    kind: 'reel',
    author: 'guitar_sessions',
    location: 'Acoustic Reel',
    avatar: px('10408397'),
    mediaKind: 'video',
    mediaUrl: sample('jellyfish', '720', 'Jellyfish_720_10s_1MB.mp4'),
    poster: px('18368848'),
    caption: 'बैलेड की धुन पर एक सेशन की झलक।',
    likes: 1875,
    comments: [],
    createdAt: '2026-12-06T16:45:00.000Z',
  },
];
