export interface GeneratedSong {
  id: string;
  title: string;
  topic: string;
  style: string;
  mood: string;
  lyrics: string;
  beatPrompt: string;
  coverHue: number;
  createdAt: string;
}

export const STYLE_OPTIONS = [
  'Bhojpuri DJ',
  'Romantic Bhojpuri',
  'Sad Hindi',
  'Punjabi-Hindi Fusion',
] as const;

export const MOOD_OPTIONS = [
  'देसी ठुमका (Party)',
  'रोमांटिक (Love)',
  'दर्द / विरह (Sad)',
  'होसियारी (Motivational)',
] as const;

interface LyricBank {
  openers: string[];
  hooks: string[];
  antara: string[];
  closers: string[];
}

const BANKS: Record<string, LyricBank> = {
  'Bhojpuri DJ': {
    openers: ['रात भर बाजे डीजे बाजा', 'फलिया में बाजे धमाका', 'आज के रात बास बोले जोर से'],
    hooks: ['नाचेला आ गइल नईया जमाना', 'थुमका लगा के चलेली रानी', 'बंपर बास चढ़ गइल में'],
    antara: ['चटनी-चटनी बाजे स्पीकर', 'परदेसिया डांस फ्लोर पे आ', 'सबके टांग हिल गइल बीट से'],
    closers: ['डीजे वाले बाजा और जोर से', 'मेला पूरा झूम गइल आज'],
  },
  'Romantic Bhojpuri': {
    openers: ['तोहार आँखि के जादू', 'सांवरिया तोसे प्रीत लगाई', 'चंदा तू हमरो सूरज तू'],
    hooks: ['का करू दिल में तू बस गइल', 'तोहरे बिना जिया ना लागे', 'पहिली नजर में ही बलिहार'],
    antara: ['गलिया-गलिया खोजली तोहें', 'राती-दिनिया बीते ना', 'आँचलिया में छुपा ले हमरा'],
    closers: ['सइयाँ मिलेंगे आज तो', 'प्रीत के फूल मोर खिल गइल'],
  },
  'Sad Hindi': {
    openers: ['बारिशें और तेरी यादें', 'चाँद भी आज बुझा बुझा', 'खाली हाथ रह गए हम'],
    hooks: ['तेरे बिना अधूरी है कहानी', 'वादों की छत गिर गई', 'माफ करना, मोहब्बत में हार गए'],
    antara: ['तू ने ठुकराया, हम बिखर गए', 'कागज़ पे लिखी तक़दीर सी', 'रुह में बसा है एक दर्द'],
    closers: ['अलविदा कह दिया दिल ने', 'यादें भी अब सताने लगीं'],
  },
  'Punjabi-Hindi Fusion': {
    openers: ['Chandigarh दे रात नु', 'गड्डी रेड रंगीती, दिल देख लिया', 'Sheesha down, बीट ऊपर'],
    hooks: ['Desi swag नाल मिल गई', 'अट्ट करती तेरा glow', 'Bhangra पे बोल बोले'],
    antara: ['लुड्डे दे विच बोल बलिए', 'दिल्ली दे पट्टे पे नाचें', 'होठ नीले, अदा लड़के वर्गी'],
    closers: ['Party करनी ਐ आज रात', 'मिल के गाना रोल करते'],
  },
};

const BEAT_PROMPTS: Record<string, string> = {
  'Bhojpuri DJ':
    'Bhojpuri DJ remix, 128 BPM, heavy 808 bass drops, dhol + tabla loops, catchy synth hook, festival energy, desi club banger, male energetic vocal style',
  'Romantic Bhojpuri':
    'Romantic Bhojpuri melody, 92 BPM, soft tabla and bansuri (flute) intro, warm acoustic guitar, gentle 808s, sweet male/female duet vocal, emotional and soothing',
  'Sad Hindi':
    'Sad Hindi ballad, 75 BPM, solo piano and strings, rainy lo-fi texture, soft brush drums, broken heartfelt male vocal, cinematic emotional build',
  'Punjabi-Hindi Fusion':
    'Punjabi-Hindi fusion, 100 BPM, dhol and tumbi with modern trap hi-hats, punchy 808s, energetic rap-sung hybrid vocal, party anthem vibe',
};

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function titleCase(text: string): string {
  return text.trim() || 'बेनामी गीत';
}

export function generateLyrics(topic: string, style: string): string {
  const bank = BANKS[style] ?? BANKS['Bhojpuri DJ'];
  const theme = topic.trim();
  const mukhda = [pick(bank.openers), theme ? theme : pick(bank.hooks), pick(bank.hooks)];
  const antara = [pick(bank.antara), theme ? `${theme} — ${pick(bank.antara)}` : pick(bank.antara), pick(bank.closers)];

  return [
    '[मुखड़ा]',
    ...mukhda,
    '',
    '[मुखड़ा दोहराव]',
    ...mukhda.slice(0, 2),
    mukhda[2],
    '',
    '[अंतरा 1]',
    ...antara,
    '',
    '[अंतरा 2]',
    ...[...antara].reverse(),
    '',
    '[आउट्रो]',
    pick(bank.closers),
    'जय हो, जय हो — GRB JRV AI',
  ].join('\n');
}

export function generateBeatPrompt(topic: string, style: string, mood: string): string {
  const base = BEAT_PROMPTS[style] ?? BEAT_PROMPTS['Bhojpuri DJ'];
  const theme = topic.trim();
  return [base, mood && `mood: ${mood}`, theme && `theme/subject: ${theme}`, 'song length ~2:30, radio-ready mix']
    .filter(Boolean)
    .join(', ');
}

export function generateSong(topic: string, style: string, mood: string): GeneratedSong {
  const title = titleCase(topic).slice(0, 40);
  return {
    id: `song-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
    title,
    topic: topic.trim(),
    style,
    mood,
    lyrics: generateLyrics(topic, style),
    beatPrompt: generateBeatPrompt(topic, style, mood),
    coverHue: Math.floor(Math.random() * 360),
    createdAt: new Date().toISOString(),
  };
}
