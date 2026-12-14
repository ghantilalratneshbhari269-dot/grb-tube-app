import BrandLogo from '@/components/BrandLogo';
import { SEED_POSTS } from '@/data/gram';
import { useGramFeed } from '@/hooks/useGramFeed';
import { useStudioSongs } from '@/hooks/useStudioSongs';

export default function ProfileSection() {
  const { songs } = useStudioSongs();
  const feed = useGramFeed();
  const userPosts = feed.posts.filter((post) => post.kind === 'user').length;
  const stats = [
    { label: 'AI गाने', value: songs.length },
    { label: 'Gram पोस्ट', value: SEED_POSTS.length + userPosts },
    { label: 'मेरी पोस्ट', value: userPosts },
  ];

  return (
    <div className="space-y-6 px-4 pb-6 pt-6">
      <section className="flex flex-col items-center gap-3 text-center">
        <BrandLogo size={112} />
        <div>
          <h2 className="gold-cyan-text text-xl font-black tracking-wide">GRB Official</h2>
          <p className="mt-1 text-xs text-zinc-400">Kapurthala • Bhojpuri Music Studio</p>
        </div>
      </section>

      <section className="grid grid-cols-3 gap-2">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-[#262626] bg-[#141414] px-2 py-4 text-center">
            <p className="text-lg font-black text-white">{stat.value}</p>
            <p className="mt-1 text-[10px] text-zinc-400">{stat.label}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
