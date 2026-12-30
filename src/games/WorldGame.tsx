import { useEffect, useState } from 'react';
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
  Heart,
} from 'lucide-react';

type WorldMode =
  | 'open'
  | 'driving'
  | 'racing'
  | 'superhero'
  | 'island'
  | 'business'
  | 'adventure';

interface Obstacle {
  id: number;
  lane: number; // 0, 1, 2
  y: number; // 0 to 105
  type: 'car' | 'coin' | 'boost';
  emoji: string;
}

const WORLDS: {
  id: WorldMode;
  name: string;
  desc: string;
  sky: string;
  sideBg: string;
  roadBg: string;
  accent: string;
  baseSpeed: number;
  icon: typeof Globe;
}[] = [
  {
    id: 'open',
    name: 'Open World',
    desc: 'आज़ाद शहर • दिन का मौसम • ट्रैफ़िक से बचो, कॉइन उठाओ',
    sky: 'from-sky-900 via-slate-900 to-emerald-950',
    sideBg: 'bg-emerald-900/70',
    roadBg: 'bg-zinc-800',
    accent: 'bg-sky-400 text-black',
    baseSpeed: 2.2,
    icon: Globe,
  },
  {
    id: 'driving',
    name: 'Driving',
    desc: 'हाईवे मोड • देसी थार/गाड़ी • तेज़ ट्रैफ़िक कंट्रोल',
    sky: 'from-amber-950 via-zinc-900 to-black',
    sideBg: 'bg-amber-950/80',
    roadBg: 'bg-neutral-900',
    accent: 'bg-amber-400 text-black',
    baseSpeed: 2.8,
    icon: Car,
  },
  {
    id: 'racing',
    name: 'Racing',
    desc: 'नाइट्रो बूस्ट • रेस ट्रैक • डबल स्पीड मोड',
    sky: 'from-red-950 via-slate-950 to-orange-950',
    sideBg: 'bg-red-950/80',
    roadBg: 'bg-slate-900',
    accent: 'bg-red-500 text-white',
    baseSpeed: 3.6,
    icon: Zap,
  },
  {
    id: 'superhero',
    name: 'Superhero',
    desc: 'सुपर जंप दबाकर गाड़ियों के ऊपर से उड़ो!',
    sky: 'from-indigo-950 via-purple-950 to-slate-950',
    sideBg: 'bg-purple-950/80',
    roadBg: 'bg-indigo-950',
    accent: 'bg-purple-400 text-black',
    baseSpeed: 2.9,
    icon: Shield,
  },
  {
    id: 'island',
    name: 'Island',
    desc: 'समुद्र किनारा • नारियल के पेड़ • बीच एडवेंचर',
    sky: 'from-teal-900 via-cyan-950 to-slate-950',
    sideBg: 'bg-cyan-800/70',
    roadBg: 'bg-amber-200/20',
    accent: 'bg-cyan-400 text-black',
    baseSpeed: 2.3,
    icon: Palmtree,
  },
  {
    id: 'business',
    name: 'Business',
    desc: 'डबल कॉइन मोड • हर कॉइन पर ज़्यादा कमाई',
    sky: 'from-emerald-950 via-slate-900 to-zinc-950',
    sideBg: 'bg-emerald-950/80',
    roadBg: 'bg-zinc-900',
    accent: 'bg-emerald-400 text-black',
    baseSpeed: 2.5,
    icon: Briefcase,
  },
  {
    id: 'adventure',
    name: 'Adventure',
    desc: 'रात का नियॉन शहर • चमकती लाइट्स • खज़ाना चैलेंज',
    sky: 'from-slate-950 via-blue-950 to-black',
    sideBg: 'bg-blue-950/80',
    roadBg: 'bg-slate-950',
    accent: 'bg-blue-400 text-black',
    baseSpeed: 3.1,
    icon: Moon,
  },
];

const CAR_EMOJIS = ['🚗', '🚕', '🚌', '🚚', '🚙'];
const LANE_POSITIONS = [20, 50, 80]; // % inside road

export default function WorldGame({ onClose }: { onClose?: () => void }) {
  const [mode, setMode] = useState<WorldMode>('open');
  const [lane, setLane] = useState(1); // 0 left, 1 center, 2 right
  const [inCar, setInCar] = useState(true);
  const [coins, setCoins] = useState(0);
  const [score, setScore] = useState(0);
  const [health, setHealth] = useState(3);
  const [boostActive, setBoostActive] = useState(false);
  const [jumpActive, setJumpActive] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [roadOffset, setRoadOffset] = useState(0);
  const [items, setItems] = useState<Obstacle[]>([]);

  const current = WORLDS.find((w) => w.id === mode) || WORLDS[0];

  const resetGame = () => {
    setLane(1);
    setCoins(0);
    setScore(0);
    setHealth(3);
    setBoostActive(false);
    setJumpActive(false);
    setGameOver(false);
    setItems([]);
  };

  // मुख्य गेम लूप: सड़क चलाना, ट्रैफ़िक व कॉइन बनाना और टक्कर चेक करना
  useEffect(() => {
    if (gameOver) return;

    const speed = current.baseSpeed * (boostActive ? 1.8 : 1);

    const timer = window.setInterval(() => {
      setRoadOffset((prev) => (prev + speed * 4) % 80);
      setScore((s) => s + (boostActive ? 3 : 1));

      setItems((prev) => {
        const next: Obstacle[] = [];
        for (const item of prev) {
          const newY = item.y + speed;

          // प्लेयर के पास पहुँचने पर टक्कर/कॉइन चेक (प्लेयर y ~ 78%)
          const hitPlayer = item.lane === lane && newY >= 71 && newY <= 86;

          if (hitPlayer) {
            if (item.type === 'coin') {
              setCoins((c) => c + (mode === 'business' ? 20 : 10));
              setScore((s) => s + 15);
              continue;
            }
            if (item.type === 'boost') {
              setBoostActive(true);
              window.setTimeout(() => setBoostActive(false), 2500);
              continue;
            }
            if (item.type === 'car') {
              // अगर सुपर जंप या नाइट्रो बूस्ट चालू है तो टक्कर नहीं होगी
              if (!jumpActive && !boostActive) {
                setHealth((h) => {
                  const updated = h - 1;
                  if (updated <= 0) setGameOver(true);
                  return Math.max(0, updated);
                });
                continue;
              }
            }
          }

          if (newY < 105) {
            next.push({ ...item, y: newY });
          }
        }

        // नए कॉइन या ट्रैफ़िक गाड़ियाँ स्पॉन करना
        if (Math.random() < 0.08 && next.length < 7) {
          const randomLane = Math.floor(Math.random() * 3);
          const blocked = next.some((it) => it.lane === randomLane && it.y < 22);
          if (!blocked) {
            const roll = Math.random();
            if (roll < 0.5) {
              next.push({
                id: Date.now() + Math.random(),
                lane: randomLane,
                y: -8,
                type: 'car',
                emoji: CAR_EMOJIS[Math.floor(Math.random() * CAR_EMOJIS.length)],
              });
            } else if (roll < 0.9) {
              next.push({
                id: Date.now() + Math.random(),
                lane: randomLane,
                y: -8,
                type: 'coin',
                emoji: '🪙',
              });
            } else {
              next.push({
                id: Date.now() + Math.random(),
                lane: randomLane,
                y: -8,
                type: 'boost',
                emoji: '⚡',
              });
            }
          }
        }

        return next;
      });
    }, 45);

    return () => window.clearInterval(timer);
  }, [current.baseSpeed, lane, mode, gameOver, boostActive, jumpActive]);

  const moveLeft = () => {
    if (gameOver) return;
    setLane((l) => Math.max(0, l - 1));
  };

  const moveRight = () => {
    if (gameOver) return;
    setLane((l) => Math.min(2, l + 1));
  };

  const triggerPower = () => {
    if (gameOver) return;
    if (mode === 'superhero') {
      setJumpActive(true);
      window.setTimeout(() => setJumpActive(false), 900);
    } else {
      setBoostActive(true);
      window.setTimeout(() => setBoostActive(false), 1800);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-[9999] flex flex-col bg-gradient-to-b ${current.sky} text-white select-none`}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between border-b border-white/10 bg-black/50 px-3 py-2 backdrop-blur">
        <div>
          <p className="text-xs font-black tracking-wide">GRB 7-IN-1 WORLD</p>
          <div className="flex items-center gap-2 text-[10px] text-zinc-200">
            <span>{current.name}</span>
            <span>🪙 {coins}</span>
            <span>⭐ {score}</span>
            <span className="flex items-center gap-0.5 text-red-400">
              {Array.from({ length: health }).map((_, i) => (
                <Heart key={i} className="h-3 w-3 fill-red-500 text-red-500" />
              ))}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={resetGame}
            className="rounded-full bg-white/10 p-1.5 text-zinc-200 active:scale-95"
            aria-label="Reset Game"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-red-600 p-1.5 text-white active:scale-95"
              aria-label="Close Game"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* 7-in-1 World Switcher */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto bg-black/40 px-2.5 py-2">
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

      {/* Live Road & Game Arena */}
      <div className="relative flex flex-1 overflow-hidden">
        {/* Left Side Scenery */}
        <div className={`relative w-[14%] overflow-hidden ${current.sideBg}`}>
          <div
            className="flex flex-col items-center gap-12 text-xl opacity-80"
            style={{ transform: `translateY(${roadOffset - 40}px)` }}
          >
            <span>{mode === 'island' ? '🌴' : mode === 'adventure' ? '🏮' : '🌳'}</span>
            <span>{mode === 'business' ? '🏢' : '🌲'}</span>
            <span>{mode === 'island' ? '🌴' : '🏠'}</span>
            <span>{mode === 'adventure' ? '💡' : '🌳'}</span>
            <span>{mode === 'business' ? '🏦' : '🌲'}</span>
            <span>{mode === 'island' ? '🌴' : '🌳'}</span>
          </div>
        </div>

        {/* Center 3-Lane Road */}
        <div className={`relative flex-1 overflow-hidden border-x-4 border-white/40 ${current.roadBg}`}>
          {/* Lane Dividers */}
          <div
            className="absolute bottom-0 top-0 left-1/3 w-1 -translate-x-1/2"
            style={{
              backgroundImage:
                'repeating-linear-gradient(to bottom, rgba(255,255,255,0.65) 0 28px, transparent 28px 56px)',
              backgroundPositionY: `${roadOffset}px`,
            }}
          />
          <div
            className="absolute bottom-0 top-0 left-2/3 w-1 -translate-x-1/2"
            style={{
              backgroundImage:
                'repeating-linear-gradient(to bottom, rgba(255,255,255,0.65) 0 28px, transparent 28px 56px)',
              backgroundPositionY: `${roadOffset}px`,
            }}
          />

          {/* Mode Description Pill */}
          <div className="absolute left-2 right-2 top-2 z-20 rounded-full border border-white/10 bg-black/50 px-3 py-1 text-center text-[10px] text-zinc-200 backdrop-blur">
            {current.desc}
          </div>

          {/* Obstacles / Coins / Boosts */}
          {items.map((item) => (
            <div
              key={item.id}
              style={{
                left: `${LANE_POSITIONS[item.lane]}%`,
                top: `${item.y}%`,
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 text-3xl drop-shadow-lg"
            >
              {item.emoji}
            </div>
          ))}

          {/* Player Vehicle / Character */}
          <div
            style={{
              left: `${LANE_POSITIONS[lane]}%`,
              top: '78%',
            }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-100 ${
              jumpActive ? 'scale-125 -translate-y-10 drop-shadow-[0_0_20px_rgba(192,132,252,0.9)]' : ''
            } ${boostActive ? 'drop-shadow-[0_0_20px_rgba(251,191,36,0.95)]' : ''}`}
          >
            <div
              className={`flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-white/70 text-3xl shadow-2xl ${
                boostActive
                  ? 'bg-amber-500'
                  : jumpActive
                    ? 'bg-purple-500'
                    : inCar
                      ? 'bg-cyan-500'
                      : 'bg-emerald-500'
              }`}
            >
              {inCar ? (mode === 'racing' ? '🏎️' : '🚙') : mode === 'superhero' ? '🦸' : '🏃'}
            </div>
            {boostActive && (
              <div className="mt-0.5 text-center text-sm font-black text-amber-300">🔥🔥</div>
            )}
          </div>

          {/* Game Over Overlay */}
          {gameOver && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-black/80 px-4 text-center backdrop-blur-sm">
              <p className="text-2xl font-black text-red-400">GAME OVER</p>
              <p className="text-sm text-zinc-200">
                🪙 कॉइन: {coins} • ⭐ स्कोर: {score}
              </p>
              <button
                type="button"
                onClick={resetGame}
                className="rounded-full bg-amber-400 px-6 py-2.5 text-sm font-black text-black active:scale-95"
              >
                🔄 फिर से खेलो
              </button>
            </div>
          )}
        </div>

        {/* Right Side Scenery */}
        <div className={`relative w-[14%] overflow-hidden ${current.sideBg}`}>
          <div
            className="flex flex-col items-center gap-12 text-xl opacity-80"
            style={{ transform: `translateY(${roadOffset - 40}px)` }}
          >
            <span>{mode === 'island' ? '🌊' : mode === 'adventure' ? '✨' : '🏢'}</span>
            <span>{mode === 'island' ? '🌴' : '🌳'}</span>
            <span>{mode === 'business' ? '💰' : '🏠'}</span>
            <span>{mode === 'adventure' ? '🏮' : '🌲'}</span>
            <span>{mode === 'island' ? '🌴' : '🌳'}</span>
            <span>{mode === 'business' ? '🏢' : '🌳'}</span>
          </div>
        </div>
      </div>

      {/* Bottom Touch Controls (Fully Visible Above Android Nav) */}
      <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-black/75 px-4 pb-6 pt-3 backdrop-blur">
        {/* Left / Right Steering */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={moveLeft}
            className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 text-2xl font-black text-white active:scale-95 active:bg-white/30"
            aria-label="Move Left"
          >
            ◀
          </button>
          <button
            type="button"
            onClick={moveRight}
            className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 text-2xl font-black text-white active:scale-95 active:bg-white/30"
            aria-label="Move Right"
          >
            ▶
          </button>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setInCar((c) => !c)}
            className={`rounded-2xl px-4 py-3.5 text-xs font-black active:scale-95 ${
              inCar ? 'bg-red-500 text-white' : 'bg-amber-400 text-black'
            }`}
          >
            {inCar ? 'उतरो' : '🚙 गाड़ी'}
          </button>
          <button
            type="button"
            onClick={triggerPower}
            className="rounded-2xl bg-cyan-400 px-4 py-3.5 text-xs font-black text-black active:scale-95"
          >
            {mode === 'superhero' ? '⚡ जंप' : '🔥 बूस्ट'}
          </button>
        </div>
      </div>
    </div>
  );
}
