export const DEFAULT_FEED_QUERY = 'Bhojpuri New Song 2026';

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

export function isHindiQuery(q: string): boolean {
  const lower = q.toLowerCase();
  if (HINDI_FRESH_MIXES.some((item) => item.toLowerCase() === lower)) return true;
  return /\b(hindi|bollywood|arijit|jubin|atif|neha kakkar|shreya ghoshal|arman malik|udit narayan|kumar sanu|alka yagnik|badshah|honey singh|guru randhawa)\b/i.test(q);
}

export function pickNextFreshQuery(current: string): string {
  const pool = isHindiQuery(current) ? HINDI_FRESH_MIXES : BHOJPURI_FRESH_MIXES;
  const filtered = pool.filter((q) => q !== current);
  const index = Math.floor(Math.random() * filtered.length);
  return filtered[index] || pool[0];
}

export const FEED_CATEGORIES = [
  { label: 'सभी भोजपुरी', query: DEFAULT_FEED_QUERY, lang: 'bhojpuri' as const },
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
