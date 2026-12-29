import { useState } from 'react';
import {
  Globe,
  Car,
  Zap,
  Shield,
  Palmtree,
  Briefcase,
  Moon,
  X,
  RotateCcw,
} from 'lucide-react';

type WorldMode =
  | 'open'
  | 'driving'
  | 'racing'
  | 'superhero'
  | 'island'
  | 'business'
  | 'adventure';

const WORLDS: {
  id: WorldMode;
  name: string;
  desc: string;
  bg: string;
  accent: string;
  icon: typeof Globe;
}[] = [
  {
    id: 'open',
    name: 'Open World',
    desc: 'आज़ाद शहर • दिन का मौसम • पैदल घूमो या गाड़ी चलाओ',
    bg: 'from-sky-900 via-slate-900 to-emerald-950',
    accent: 'bg-sky-500 text-black',
    icon: Globe,
  },
  {
    id: 'driving',
    name: 'Driving',
    desc: 'हाईवे मोड • देसी थार/गाड़ी • ट्रैफिक और हॉर्न कंट्रोल',
    bg: 'from-amber-950 via-zinc-900 to-black',
    accent: 'bg-amber-400 text-black',
    icon: Car,
  },
  {
    id: 'racing',
    name: 'Racing',
    desc: 'नाइट्रो बूस्ट • रेस ट्रैक लाइट्स • तेज़ स्पीड मोड',
    bg: 'from-red-950 via-slate-950 to-orange-950',
    accent: 'bg-red-500 text-white',
    icon: Zap,
  },
  {
    id: 'superhero',
    name: 'Superhero',
    desc: 'सुपर जंप • सुपर स्पीड • पावर मोड चालू',
    bg: 'from-indigo-950 via-purple-950 to-slate-950',
    accent: 'bg-purple-400 text-black',
    icon: Shield,
  },
  {
    id: 'island',
    name: 'Island',
    desc: 'समुद्र किनारा • टापू और एडवेंचर ज़ोन',
    bg: 'from-teal-900 via-cyan-950 to-slate-950',
    accent: 'bg-cyan-400 text-black',
    icon: Palmtree,
  },
  {
    id: 'business',
    name: 'Business',
    desc: 'दुकानें और मिशन पॉइंट्स • कॉइन कमाने का मोड',
    bg: 'from-emerald-950 via-slate-900 to-zinc-950',
    accent: 'bg-emerald-400 text-black',
    icon: Briefcase,
  },
  {
    id: 'adventure',
    name: 'Adventure',
    desc: 'रात का माहौल • चमकती लाइट्स • खज़ाना चैलेंज',
    bg: 'from-slate-950 via-blue-950 to-black',
    accent: 'bg-blue-400 text-black',
    icon: Moon,
  },
];

export default function WorldGame({ onClose }: { onClose?: () => void }) {
  const [mode, setMode] = useState<WorldMode>('open');
  const [pos, setPos] = useState({ x: 50, y: 55 });
  const [inCar, setInCar] = useState(false);
  const [coins, setCoins] = useState(100);
  const [score, setScore] = useState(0);

  const current = WORLDS.find((w) => w.id === mode) || WORLDS[0];
  const step = inCar ? 8 : mode === 'superhero' ? 10 : mode === 'racing' ? 12 : 5;

  const move = (dx: number, dy: number) => {
    setPos((prev) => ({
      x: Math.max(6, Math.min(94, prev.x + dx * step)),
      y: Math.max(12, Math.min(88, prev.y + dy * step)),
    }));
    setScore((s) => s + (inCar ? 5 : 2));
    if (mode === 'business' && Math.random() > 0.7) {
      setCoins((c) => c + 10);
    }
  };

  const resetGame = () => {
    setPos({ x: 50, y: 55 });
    setInCar(false);
    setScore(0);
  };

  return (
    <div className={`fixed inset-0 z-50 flex flex-col bg-gradient-to-b ${current.bg} text-white select-none`}>
      {/* Top Bar */}
      <div className="flex items-center justify-between border-b border-white/10 bg-black/40 px-3 py-2 backdrop-blur">
        <div>
          <p className="text-xs font-black tracking-wide">GRB 7-IN-1 WORLD</p>
          <p className="text-[10px] text-zinc-300">{current.name} • 🪙 {coins} • ⭐ {score}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={resetGame}
            className="rounded-full bg-white/10 p-1.5 text-zinc-200 active:scale-95"
            aria-label="Reset"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-red-600/90 p-1.5 text-white active:scale-95"
              aria-label="Close Game"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* 7-in-1 World Switcher */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto bg-black/30 px-2.5 py-2">
        {WORLDS.map((w) => {
          const Icon = w.icon;
          const active = w.id === mode;
          return (
            <button
              key={w.id}
              type="button"
              onClick={() => setMode(w.id)}
              className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold transition active:scale-95 ${
                active ? w.accent : 'bg-white/10 text-zinc-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {w.name}
            </button>
          );
        })}
      </div>

      {/* Game World Arena */}
      <div className="relative flex-1 overflow-hidden">
        <div className="absolute left-3 right-3 top-2 rounded-xl border border-white/10 bg-black/40 px-3 py-1.5 text-center text-[11px] text-zinc-200 backdrop-blur">
          {current.desc}
        </div>

        {/* Road / Map Grid */}
        <div className="absolute inset-0 opacity-20" style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.2) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }} />

        {/* Player / Car */}
        <div
          style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
          className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-150"
        >
          <div className={`flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-white/60 shadow-2xl ${inCar ? 'bg-amber-500 text-2xl' : 'bg-cyan-500 text-2xl'}`}>
            {inCar ? '🚙' : mode === 'superhero' ? '🦸' : '🧍'}
          </div>
        </div>
      </div>

      {/* Mobile Touch Controls */}
      <div className="flex items-center justify-between border-t border-white/10 bg-black/50 px-5 py-4 backdrop-blur">
        {/* D-Pad */}
        <div className="grid grid-cols-3 gap-1.5">
          <div />
          <button
            type="button"
            onClick={() => move(0, -1)}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 text-lg font-bold active:bg-white/30"
          >
            ▲
          </button>
          <div />
          <button
            type="button"
            onClick={() => move(-1, 0)}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 text-lg font-bold active:bg-white/30"
          >
            ◀
          </button>
          <button
            type="button"
            onClick={() => move(0, 1)}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 text-lg font-bold active:bg-white/30"
          >
            ▼
          </button>
          <button
            type="button"
            onClick={() => move(1, 0)}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 text-lg font-bold active:bg-white/30"
          >
            ▶
          </button>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => setInCar((c) => !c)}
            className={`rounded-full px-5 py-2.5 text-xs font-black active:scale-95 ${
              inCar ? 'bg-red-500 text-white' : 'bg-amber-400 text-black'
            }`}
          >
            {inCar ? 'गाड़ी से उतरो' : '🚙 गाड़ी में बैठो'}
          </button>
          <button
            type="button"
            onClick={() => {
              setCoins((c) => c + 25);
              setScore((s) => s + 20);
            }}
            className="rounded-full bg-cyan-400 px-5 py-2.5 text-xs font-black text-black active:scale-95"
          >
            {mode === 'superhero' ? '⚡ सुपर जंप' : mode === 'racing' ? '🔥 नाइट्रो बूस्ट' : '⭐ मिशन पूरा'}
          </button>
        </div>
      </div>
    </div>
  );
}

