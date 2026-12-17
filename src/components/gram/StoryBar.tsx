import { Plus, User } from 'lucide-react';
import { loadUserProfile } from '@/data/gram';

interface StoryBarProps {
  onAddStory?: () => void;
}

export default function StoryBar({ onAddStory }: StoryBarProps) {
  const profile = loadUserProfile();

  return (
    <div className="no-scrollbar flex gap-3.5 overflow-x-auto border-b border-[#1f1f1f] px-3 py-3">
      <button
        type="button"
        onClick={onAddStory}
        className="group flex w-16 shrink-0 flex-col items-center gap-1.5"
      >
        <span className="relative rounded-full bg-gradient-to-tr from-amber-400 via-pink-500 to-cyan-400 p-[2.5px] transition group-hover:scale-105">
          {profile.avatar ? (
            <img
              src={profile.avatar}
              alt={profile.name}
              className="h-14 w-14 rounded-full border-2 border-[#080808] object-cover"
            />
          ) : (
            <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#080808] bg-[#161616] text-zinc-400">
              <User className="h-6 w-6" />
            </span>
          )}
          <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#080808] bg-cyan-400">
            <Plus className="h-3 w-3 text-black" />
          </span>
        </span>
        <span className="w-full truncate text-center text-[10px] text-zinc-300">Your Story</span>
      </button>
    </div>
  );
}
