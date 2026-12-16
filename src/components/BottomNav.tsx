import { Home, Instagram, Plus, User, Zap, type LucideIcon } from 'lucide-react';
import type { SectionId } from '@/data/sections';

interface BottomNavProps {
  active: SectionId;
  onChange: (section: SectionId) => void;
}

interface NavButtonProps {
  icon: LucideIcon;
  label: string;
  isActive: boolean;
  onClick: () => void;
}

function NavButton({ icon: Icon, label, isActive, onClick }: NavButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={isActive ? 'page' : undefined}
      className={`flex flex-col items-center gap-1 transition active:scale-95 ${
        isActive ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
      }`}
    >
      <Icon className="h-5 w-5" />
      <span>{label}</span>
    </button>
  );
}

export default function BottomNav({ active, onChange }: BottomNavProps) {
  return (
    <nav className="absolute inset-x-0 bottom-0 z-50 flex h-16 items-center justify-around border-t border-[#222] bg-[#0f0f0f] text-[10px] font-medium">
      <NavButton icon={Home} label="होम" isActive={active === 'tube'} onClick={() => onChange('tube')} />
      <NavButton icon={Zap} label="Shorts" isActive={active === 'shorts'} onClick={() => onChange('shorts')} />
      <button
        type="button"
        onClick={() => onChange('studio')}
        aria-label="Open AI Studio"
        className="-mt-5 flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-tr from-brand-gold to-brand-cyan p-0.5 shadow-lg transition active:scale-95"
      >
        <span className="flex h-full w-full items-center justify-center rounded-full bg-black">
          <Plus className="h-5 w-5 text-white" />
        </span>
      </button>
      <NavButton icon={Instagram} label="GRB Gram" isActive={active === 'gram'} onClick={() => onChange('gram')} />
      <NavButton icon={User} label="प्रोफ़ाइल" isActive={active === 'profile'} onClick={() => onChange('profile')} />
    </nav>
  );
}
