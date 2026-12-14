import { Plus } from 'lucide-react';
import { STORIES } from '@/data/gram';

export default function StoryBar() {
  return (
    <div className="no-scrollbar flex gap-3.5 overflow-x-auto border-b border-[#1f1f1f] px-3 py-3">
      {STORIES.map((story) => {
        const isOwn = story.id === 'own';
        return (
          <button key={story.id} type="button" className="group flex w-16 shrink-0 flex-col items-center gap-1.5">
            <span
              className={`relative rounded-full p-[2.5px] transition group-hover:scale-105 ${
                isOwn ? 'bg-zinc-700' : 'bg-gradient-to-tr from-amber-400 via-pink-500 to-cyan-400'
              }`}
            >
              <img
                src={story.image}
                alt=""
                className="h-14 w-14 rounded-full border-2 border-[#080808] object-cover"
              />
              {isOwn && (
                <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#080808] bg-cyan-400">
                  <Plus className="h-3 w-3 text-black" />
                </span>
              )}
            </span>
            <span className="w-full truncate text-center text-[10px] text-zinc-300">{story.label}</span>
          </button>
        );
      })}
    </div>
  );
}
