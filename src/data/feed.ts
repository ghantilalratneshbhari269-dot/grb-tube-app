export const DEFAULT_FEED_QUERY = 'Trending India videos 2026';

export const ALL_FRESH_MIXES = [
  'Trending India videos 2026',
  'Cricket highlights India comedy vlog 2026',
  'Latest Bhojpuri Hindi songs 2026',
  'Viral comedy sports tech videos India 2026',
  'New Bollywood movie trailer vlog India 2026',
  'Entertainment news gaming India 2026',
];

export const BHOJPURI_FRESH_MIXES = [
  'Bhojpuri New Song 2026',
  'Latest Bhojpuri Hit Songs 2026',
  'Trending Bhojpuri Video Song 2026',
  'Bhojpuri DJ Remix Nonstop 2026',
  'New Bhojpuri Romantic Song 2026',
  'Superhit Bhojpuri Gaana 2026',
  'Khesari Lal Pawan Singh Neelkamal New Song 2026',
  'Shilpi Raj New Bhojpuri Song 2026',
];

export const HINDI_FRESH_MIXES = [
  'Bollywood New Songs 2026',
  'Latest Hindi Hit Songs 2026',
  'Trending Hindi Video Song 2026',
  'Bollywood Romantic Songs 2026',
  'Hindi DJ Remix Party Songs 2026',
  'Arijit Singh Jubin Nautiyal New Song 2026',
];

export function isAllMixQuery(q: string): boolean {
  const lower = q.toLowerCase();
  if (ALL_FRESH_MIXES.some((item) => item.toLowerCase() === lower)) return true;
  return /\b(trending india|cricket highlights|comedy vlog|viral comedy|sports tech|entertainment news|gaming india)\b/i.test(q);
}

export function isHindiQuery(q: string): boolean {
  const lower = q.toLowerCase();
  if (HINDI_FRESH_MIXES.some((item) => item.toLowerCase() === lower)) return true;
  return /\b(hindi|bollywood|arijit|jubin|atif|neha kakkar|shreya ghoshal|arman malik|udit narayan|kumar sanu|alka yagnik|badshah|honey singh|guru randhawa)\b/i.test(q);
}

export function pickNextFreshQuery(current: string): string {
  const pool = isAllMixQuery(current)
    ? ALL_FRESH_MIXES
    : isHindiQuery(current)
    ? HINDI_FRESH_MIXES
    : BHOJPURI_FRESH_MIXES;
  const filtered = pool.filter((q) => q !== current);
  const index = Math.floor(Math.random() * filtered.length);
  return filtered[index] || pool[0];
}

export const FEED_CATEGORIES = [
  { label: 'सभी', query: DEFAULT_FEED_QUERY, lang: 'all' as const },
  { label: 'हिंदी हिट्स', query: 'Bollywood New Songs 2026', lang: 'hindi' as const },
  { label: 'हिंदी रोमांटिक', query: 'Bollywood Romantic Songs 2026', lang: 'hindi' as const },
  { label: 'बॉलीवुड DJ', query: 'Hindi DJ Remix Party Songs 2026', lang: 'hindi' as const },
  { label: 'भोजपुरी हिट्स', query: 'Bhojpuri Hit Songs 2026', lang: 'bhojpuri' as const },
  { label: 'भोजपुरी DJ', query: 'Bhojpuri DJ Remix 2026', lang: 'bhojpuri' as const },
  { label: 'पवन सिंह', query: 'Pawan Singh New Song 2026', lang: 'bhojpuri' as const },
  { label: 'शिल्पी राज', query: 'Shilpi Raj New Song 2026', lang: 'bhojpuri' as const },
  { label: 'खेसारी लाल', query: 'Khesari Lal New Song 2026', lang: 'bhojpuri' as const },
  { label: 'नीलकमल सिंह', query: 'Neelkamal Singh New Song 2026', lang: 'bhojpuri' as const },
  { label: 'अरिजीत सिंह', query: 'Arijit Singh New Song 2026', lang: 'hindi' as const },
];
