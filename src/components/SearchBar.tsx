import { useState, type FormEvent } from 'react';
import { Search, X } from 'lucide-react';

interface SearchBarProps {
  onSubmit: (query: string) => void;
}

export default function SearchBar({ onSubmit }: SearchBarProps) {
  const [value, setValue] = useState('');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const query = value.trim();
    if (query) onSubmit(query);
  };

  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-2 border-b border-[#262626] bg-[#141414] px-3 py-2">
      <div className="flex flex-1 items-center gap-2 rounded-full border border-[#333] bg-[#222] px-3 py-1.5 transition focus-within:border-brand-cyan/60">
        <Search className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
        <input
          type="text"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="GRB Tube सर्च करें या गाना खोजें..."
          aria-label="Search songs"
          className="w-full bg-transparent text-xs text-white placeholder:text-zinc-500 focus:outline-none"
        />
        {value && (
          <button
            type="button"
            onClick={() => setValue('')}
            aria-label="Clear search"
            className="text-zinc-400 transition hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      <button
        type="submit"
        className="rounded-full bg-red-600 px-4 py-1.5 text-xs font-bold text-white transition hover:bg-red-700 active:scale-95"
      >
        सर्च
      </button>
    </form>
  );
}
