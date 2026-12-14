import { CalendarClock, Eye, Hourglass, Sparkles } from 'lucide-react';
import type { SearchSort } from '@/lib/youtube';

const SORT_OPTIONS: { id: SearchSort; label: string; icon: typeof Sparkles }[] = [
  { id: 'relevance', label: 'प्रासंगिकता', icon: Sparkles },
  { id: 'date', label: 'अपलोड तारीख', icon: CalendarClock },
  { id: 'views', label: 'व्यूज़', icon: Eye },
  { id: 'duration', label: 'अवधि', icon: Hourglass },
];

interface SortFilterBarProps {
  value: SearchSort;
  onChange: (sort: SearchSort) => void;
}

export default function SortFilterBar({ value, onChange }: SortFilterBarProps) {
  return (
    <div className="no-scrollbar flex gap-2 overflow-x-auto bg-[#080808] px-3 pb-2">
      {SORT_OPTIONS.map(({ id, label, icon: Icon }) => {
        const isActive = id === value;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-pressed={isActive}
            className={`flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition active:scale-95 ${
              isActive
                ? 'border-cyan-400/60 bg-cyan-400/15 text-cyan-200'
                : 'border-[#2a2a2a] bg-[#141414] text-zinc-400 hover:bg-[#1a1a1a] hover:text-zinc-200'
            }`}
          >
            <Icon className="h-3 w-3" />
            {label}
          </button>
        );
      })}
    </div>
  );
}
