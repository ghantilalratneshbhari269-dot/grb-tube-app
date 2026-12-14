import { SECTION_IDS, SECTIONS, type SectionId } from '@/data/sections';

interface SectionTabsProps {
  active: SectionId;
  onChange: (section: SectionId) => void;
}

export default function SectionTabs({ active, onChange }: SectionTabsProps) {
  return (
    <nav aria-label="Sections" className="flex items-center justify-around border-b border-[#222] bg-[#111] py-1.5 text-xs font-bold">
      {SECTION_IDS.map((id) => {
        const meta = SECTIONS[id];
        const Icon = meta.icon;
        const isActive = id === active;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-current={isActive ? 'page' : undefined}
            className={`flex items-center gap-1.5 border-b-2 py-1 transition ${
              isActive ? meta.activeClass : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{meta.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
