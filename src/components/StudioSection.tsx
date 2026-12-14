import { useState } from 'react';
import { Library, Music2, Sparkles, Trash2, Wand2 } from 'lucide-react';
import BrandLogo from '@/components/BrandLogo';
import CreatePanel from '@/components/studio/CreatePanel';
import { useStudioSongs } from '@/hooks/useStudioSongs';

type StudioTab = 'create' | 'library';

const TABS: { id: StudioTab; label: string }[] = [
  { id: 'create', label: 'Create' },
  { id: 'library', label: 'My Songs' },
];

export default function StudioSection() {
  const [tab, setTab] = useState<StudioTab>('create');
  const { songs, removeSong } = useStudioSongs();

  return (
    <div className="space-y-4 px-3 pb-6 pt-4">
      <header className="flex items-center gap-3">
        <BrandLogo size={52} />
        <div className="min-w-0">
          <h2 className="gold-cyan-text text-lg font-black tracking-wide">GRB AI Studio</h2>
          <p className="text-[11px] text-zinc-400">JRV AI से लिरिक्स और बीट प्रॉम्प्ट बनाएं</p>
        </div>
      </header>

      <div className="flex items-center gap-2 rounded-xl border border-[#262626] bg-[#101418] px-3 py-2.5">
        <Sparkles className="h-4 w-4 shrink-0 text-amber-300" />
        <p className="text-[11px] leading-relaxed text-zinc-300">
          <span className="font-bold text-white">JRV AI</span> आपके विषय से पूरा गीत (मुखड़ा + अंतरा) और कॉपी-रेडी म्यूज़िक
          प्रॉम्प्ट बनाता है।
        </p>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#141414] p-1">
        {TABS.map((item) => {
          const isActive = tab === item.id;
          const count = item.id === 'library' ? songs.length : null;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              aria-pressed={isActive}
              className={`rounded-lg py-2 text-xs font-bold transition ${
                isActive ? 'bg-white text-black shadow' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {item.label}
              {count !== null && ` (${count})`}
            </button>
          );
        })}
      </div>

      {tab === 'create' && <CreatePanel onGoToLibrary={() => setTab('library')} />}

      {tab === 'library' && (
        <div className="space-y-3">
          {songs.length === 0 && (
            <div className="flex flex-col items-center gap-2 py-12 text-center">
              <Library className="h-8 w-8 text-zinc-600" />
              <p className="text-xs text-zinc-400">अभी कोई गाना सेव नहीं है। Create टैब से पहला गाना बनाएं।</p>
            </div>
          )}
          {songs.map((song) => (
            <article key={song.id} className="rounded-2xl border border-[#222] bg-[#121212] p-3">
              <div className="flex items-center gap-2">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                  style={{ background: `linear-gradient(135deg, hsl(${song.coverHue} 80% 55%), hsl(${(song.coverHue + 90) % 360} 80% 45%))` }}
                >
                  <Music2 className="h-4 w-4 text-white" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-sm font-bold text-white">{song.title}</h3>
                  <p className="truncate text-[11px] text-zinc-400">
                    {song.style} • {song.mood}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeSong(song.id)}
                  aria-label={`Delete ${song.title}`}
                  className="shrink-0 rounded-full p-1.5 text-zinc-500 transition hover:bg-white/10 hover:text-red-400 active:scale-95"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 space-y-2">
                <details className="group rounded-xl bg-[#0c0c0c]">
                  <summary className="flex cursor-pointer items-center gap-1.5 px-3 py-2 text-[11px] font-bold text-cyan-300">
                    <Wand2 className="h-3 w-3" /> लिरिक्स देखें
                  </summary>
                  <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap px-3 pb-3 text-xs leading-relaxed text-zinc-200">
                    {song.lyrics}
                  </pre>
                </details>
                <p className="rounded-xl bg-[#0c0c0c] p-2.5 text-[11px] leading-relaxed text-zinc-400">
                  <span className="font-bold text-amber-300">बीट प्रॉम्प्ट: </span>
                  {song.beatPrompt}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
