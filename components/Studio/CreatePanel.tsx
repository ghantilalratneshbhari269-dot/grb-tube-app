import { useState } from 'react';
import { Check, Copy, Loader2, Music, Save, Sparkles, Trash2, Wand2 } from 'lucide-react';
import { MOOD_OPTIONS, STYLE_OPTIONS } from '@/data/studio';
import { useStudioSongs } from '@/hooks/useStudioSongs';
import type { GeneratedSong } from '@/data/studio';

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };
  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition active:scale-95 ${
        copied ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-white hover:bg-white/20'
      }`}
    >
      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
      {copied ? 'कॉपी हो गया' : label}
    </button>
  );
}

export default function CreatePanel({ onGoToLibrary }: { onGoToLibrary: () => void }) {
  const [topic, setTopic] = useState('');
  const [style, setStyle] = useState<string>(STYLE_OPTIONS[0]);
  const [mood, setMood] = useState<string>(MOOD_OPTIONS[0]);
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<GeneratedSong | null>(null);
  const [saved, setSaved] = useState(false);
  const { createSong, removeSong, songs } = useStudioSongs();

  const handleGenerate = () => {
    setGenerating(true);
    setSaved(false);
    window.setTimeout(() => {
      setResult(createSong(topic, style, mood));
      setGenerating(false);
    }, 700);
  };

  const handleSave = () => {
    if (!result || saved) return;
    setSaved(true);
    onGoToLibrary();
  };

  const handleDelete = (id: string) => {
    removeSong(id);
    if (result?.id === id) setResult(null);
  };

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <label htmlFor="studio-topic" className="text-xs font-bold text-zinc-300">
          गाने का विषय / हुक
        </label>
        <input
          id="studio-topic"
          value={topic}
          onChange={(event) => setTopic(event.target.value)}
          placeholder="जैसे: गाँव की शादी, पहला प्यार, दोस्ती की जुर्रत..."
          className="w-full rounded-xl bg-[#0c0c0c] px-3 py-2.5 text-sm text-white placeholder-zinc-500 outline-none ring-1 ring-transparent transition focus:ring-cyan-400/50"
        />
      </div>

      <div className="space-y-1">
        <p className="text-xs font-bold text-zinc-300">भाषा / स्टाइल</p>
        <div className="flex flex-wrap gap-2">
          {STYLE_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setStyle(option)}
              aria-pressed={style === option}
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition active:scale-95 ${
                style === option
                  ? 'bg-gradient-to-r from-amber-400 to-cyan-400 text-black'
                  : 'border border-[#333] bg-[#1c1c1c] text-zinc-300 hover:border-amber-400/60'
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1">
        <p className="text-xs font-bold text-zinc-300">मूड</p>
        <div className="flex flex-wrap gap-2">
          {MOOD_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setMood(option)}
              aria-pressed={mood === option}
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition active:scale-95 ${
                mood === option
                  ? 'bg-cyan-400 text-black'
                  : 'border border-[#333] bg-[#1c1c1c] text-zinc-300 hover:border-cyan-400/60'
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={handleGenerate}
        disabled={generating}
        className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-cyan-300 py-3.5 text-sm font-extrabold text-black shadow-[0_0_28px_rgba(0,210,255,0.35)] transition hover:shadow-[0_0_40px_rgba(0,210,255,0.55)] active:scale-[0.99] disabled:opacity-60"
      >
        {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
        {generating ? 'गाना बन रहा है...' : 'गाना जनरेट करें'}
        <Sparkles className="h-3.5 w-3.5 opacity-70" />
      </button>
      <p className="text-center text-[10px] text-zinc-500">Powered by JRV AI — GRB AI Studio</p>

      {result && (
        <div className="space-y-3 rounded-2xl border border-cyan-400/25 bg-[#101418] p-3">
          <h3 className="text-sm font-black text-white">{result.title}</h3>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">लिरिक्स (मुखड़ा + अंतरा)</p>
              <CopyButton text={result.lyrics} label="Copy Lyrics" />
            </div>
            <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl bg-[#0c0c0c] p-3 text-xs leading-relaxed text-zinc-200">
              {result.lyrics}
            </pre>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">म्यूज़िक स्टाइल / बीट प्रॉम्प्ट</p>
              <CopyButton text={result.beatPrompt} label="Copy Prompt" />
            </div>
            <p className="rounded-xl bg-[#0c0c0c] p-3 text-xs leading-relaxed text-zinc-200">{result.beatPrompt}</p>
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={saved}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-white py-2.5 text-xs font-bold text-black transition hover:bg-zinc-200 active:scale-[0.98] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saved ? 'लाइब्रेरी में सेव हो गया' : 'Save to Library'}
          </button>
        </div>
      )}

      {songs.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-[#262626] bg-[#111] p-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            हाल के गाने ({songs.length})
          </p>
          <ul className="space-y-2">
            {songs.slice(0, 5).map((song) => (
              <li key={song.id} className="flex items-center gap-2 rounded-xl bg-[#0c0c0c] px-3 py-2">
                <Music className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span className="min-w-0 flex-1 truncate text-xs text-white">{song.title}</span>
                <span className="shrink-0 text-[10px] text-zinc-500">{song.style}</span>
                <button
                  type="button"
                  onClick={() => handleDelete(song.id)}
                  aria-label={`Delete ${song.title}`}
                  className="shrink-0 rounded-full p-1 text-zinc-500 transition hover:bg-white/10 hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
