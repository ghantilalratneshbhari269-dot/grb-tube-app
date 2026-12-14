import { Play } from 'lucide-react';
import { formatDuration, formatViews } from '@/lib/format';
import type { Video } from '@/lib/youtube';

interface VideoCardProps {
  item: Video;
  onPlay: (item: Video) => void;
}

export default function VideoCard({ item, onPlay }: VideoCardProps) {
  const thumbnail = item.thumbnail ?? `https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`;
  const duration = formatDuration(item.duration);
  const meta = [item.channel, formatViews(item.views)].filter(Boolean).join(' • ');

  return (
    <button
      type="button"
      onClick={() => onPlay(item)}
      className="group block w-full overflow-hidden rounded-xl bg-[#121212] text-left transition hover:bg-[#1a1a1a] active:scale-[0.99]"
    >
      <div className="relative aspect-video w-full overflow-hidden bg-[#181818]">
        <img
          src={thumbnail}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
        />
        <span className="absolute inset-0 flex items-center justify-center bg-black/0 transition group-hover:bg-black/30">
          <span className="flex h-11 w-11 scale-90 items-center justify-center rounded-full bg-white/90 text-black opacity-0 transition group-hover:scale-100 group-hover:opacity-100">
            <Play className="h-5 w-5 fill-black" />
          </span>
        </span>
        {duration && (
          <span className="absolute bottom-1.5 right-1.5 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-white">
            {duration}
          </span>
        )}
      </div>
      <div className="flex gap-2.5 p-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-[11px] font-bold text-brand-gold">
          {item.channel.charAt(0).toUpperCase() || 'G'}
        </div>
        <div className="min-w-0">
          <h3 className="line-clamp-2 text-xs font-semibold leading-snug text-white">{item.title}</h3>
          <p className="mt-1 truncate text-[10px] text-zinc-400">{meta}</p>
        </div>
      </div>
    </button>
  );
}
