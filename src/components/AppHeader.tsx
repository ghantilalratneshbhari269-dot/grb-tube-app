import { Bell, Search } from 'lucide-react';
import BrandLogo from '@/components/BrandLogo';

interface AppHeaderProps {
  title: string;
  searchOpen: boolean;
  onToggleSearch: () => void;
}

export default function AppHeader({ title, searchOpen, onToggleSearch }: AppHeaderProps) {
  return (
    <header className="z-50 flex items-center justify-between border-b border-[#222] bg-[#0f0f0f] px-3 py-2">
      <div className="flex items-center gap-2.5">
        <BrandLogo />
        <div>
          <h1 className="gold-cyan-text text-base font-extrabold leading-tight tracking-tight">{title}</h1>
          <p className="mt-0.5 text-[9px] font-semibold tracking-[0.2em] text-zinc-400">OFFICIAL STUDIO</p>
        </div>
      </div>
      <div className="flex items-center gap-1 text-zinc-300">
        <button
          type="button"
          onClick={onToggleSearch}
          aria-label="Toggle search"
          aria-expanded={searchOpen}
          className="rounded-full p-2 transition hover:bg-white/10 hover:text-white active:scale-95"
        >
          <Search className="h-5 w-5" />
        </button>
        <button
          type="button"
          aria-label="Notifications"
          className="relative rounded-full p-2 transition hover:bg-white/10 hover:text-white active:scale-95"
        >
          <Bell className="h-5 w-5" />
          <span className="absolute right-0.5 top-0.5 rounded-full bg-red-600 px-1 text-[9px] font-bold leading-4 text-white">
            9+
          </span>
        </button>
      </div>
    </header>
  );
}
