import { useState, type ChangeEvent } from 'react';
import { Edit3, Film, Image as ImageIcon, Music, Save, User, X } from 'lucide-react';
import BrandLogo from '@/components/BrandLogo';
import { loadUserProfile, saveUserProfile, type GramUserProfile } from '@/data/gram';
import { useGramFeed } from '@/hooks/useGramFeed';
import { useStudioSongs } from '@/hooks/useStudioSongs';

export default function ProfileSection() {
  const { songs } = useStudioSongs();
  const feed = useGramFeed();
  const [profile, setProfile] = useState<GramUserProfile>(() => loadUserProfile());
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<GramUserProfile>(profile);

  const userPosts = feed.posts.filter((post) => post.kind === 'user');
  const stats = [
    { label: 'AI गाने', value: songs.length },
    { label: 'मेरी पोस्ट', value: userPosts.length },
    { label: 'कुल पोस्ट', value: feed.posts.length },
  ];

  const openEditor = () => {
    setDraft(profile);
    setEditing(true);
  };

  const handleAvatarChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraft((prev) => ({ ...prev, avatar: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = () => {
    const cleaned: GramUserProfile = {
      name: draft.name.trim() || 'आप',
      handle: draft.handle.trim().replace(/^@+/, '') || 'grb_user',
      bio: draft.bio.trim(),
      avatar: draft.avatar,
    };
    saveUserProfile(cleaned);
    setProfile(cleaned);
    setEditing(false);
  };

  return (
    <div className="space-y-5 px-4 pb-8 pt-6">
      <section className="flex flex-col items-center gap-3 text-center">
        {profile.avatar ? (
          <img
            src={profile.avatar}
            alt={profile.name}
            className="h-24 w-24 rounded-full border-2 border-cyan-400/70 object-cover shadow-lg shadow-cyan-500/20"
          />
        ) : (
          <BrandLogo size={96} />
        )}

        <div>
          <h2 className="gold-cyan-text text-xl font-black tracking-wide">{profile.name}</h2>
          <p className="text-xs font-semibold text-cyan-300">@{profile.handle}</p>
          {profile.bio && <p className="mt-1 text-xs text-zinc-400">{profile.bio}</p>}
        </div>

        <button
          type="button"
          onClick={openEditor}
          className="flex items-center gap-1.5 rounded-full border border-[#2f2f2f] bg-[#161616] px-4 py-1.5 text-xs font-bold text-zinc-200 transition hover:border-cyan-400/60 active:scale-95"
        >
          <Edit3 className="h-3.5 w-3.5 text-cyan-300" /> प्रोफ़ाइल एडिट करें
        </button>
      </section>

      <section className="grid grid-cols-3 gap-2">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-[#262626] bg-[#141414] px-2 py-3.5 text-center">
            <p className="text-lg font-black text-white">{stat.value}</p>
            <p className="mt-0.5 text-[10px] text-zinc-400">{stat.label}</p>
          </div>
        ))}
      </section>

      <section className="space-y-2.5">
        <div className="flex items-center justify-between border-b border-[#1f1f1f] pb-2">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-300">मेरी पोस्ट ग्रिड</p>
          <span className="text-[10px] text-zinc-500">{userPosts.length} पोस्ट</span>
        </div>

        {userPosts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#2b2b2b] bg-[#111111] px-4 py-8 text-center">
            <User className="mx-auto mb-2 h-7 w-7 text-zinc-600" />
            <p className="text-xs text-zinc-400">अभी आपने कोई पोस्ट अपलोड नहीं की है।</p>
            <p className="mt-1 text-[10px] text-zinc-500">GRB Gram में जाकर "+ नई पोस्ट" से शुरुआत करें।</p>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1">
            {userPosts.map((post) => (
              <div
                key={post.id}
                className="relative aspect-square overflow-hidden rounded-lg border border-[#222222] bg-[#141414]"
              >
                {post.mediaKind === 'image' ? (
                  <img src={post.mediaUrl} alt={post.caption} className="h-full w-full object-cover" />
                ) : post.poster ? (
                  <img src={post.poster} alt={post.caption} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-[#181818] text-zinc-500">
                    {post.mediaKind === 'audio' ? <Music className="h-6 w-6" /> : <Film className="h-6 w-6" />}
                  </div>
                )}

                <span className="absolute right-1 top-1 rounded bg-black/65 p-0.5 text-white">
                  {post.mediaKind === 'video' ? (
                    <Film className="h-3 w-3" />
                  ) : post.mediaKind === 'audio' ? (
                    <Music className="h-3 w-3" />
                  ) : (
                    <ImageIcon className="h-3 w-3" />
                  )}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-3 sm:items-center">
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-[#2a2a2a] bg-[#121212] p-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-white">प्रोफ़ाइल एडिट करें</h3>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-full bg-[#222222] p-1 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col items-center gap-2">
              {draft.avatar ? (
                <img src={draft.avatar} alt="" className="h-20 w-20 rounded-full border-2 border-cyan-400 object-cover" />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-full border border-[#333] bg-[#1b1b1b] text-zinc-400">
                  <User className="h-8 w-8" />
                </div>
              )}
              <label className="cursor-pointer rounded-full bg-cyan-400/15 px-3 py-1 text-[11px] font-bold text-cyan-300">
                गैलरी से फ़ोटो चुनें
                <input type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
              </label>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="mb-1 block text-[10px] font-bold text-zinc-400">नाम</label>
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="आपका नाम"
                  className="w-full rounded-xl border border-[#2e2e2e] bg-[#1a1a1a] px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-bold text-zinc-400">यूज़रनेम (@handle)</label>
                <input
                  type="text"
                  value={draft.handle}
                  onChange={(e) => setDraft((prev) => ({ ...prev, handle: e.target.value }))}
                  placeholder="grb_user"
                  className="w-full rounded-xl border border-[#2e2e2e] bg-[#1a1a1a] px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-bold text-zinc-400">बायो</label>
                <textarea
                  rows={2}
                  value={draft.bio}
                  onChange={(e) => setDraft((prev) => ({ ...prev, bio: e.target.value }))}
                  placeholder="अपने बारे में लिखें..."
                  className="w-full rounded-xl border border-[#2e2e2e] bg-[#1a1a1a] px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveProfile}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-cyan-400 py-2.5 text-xs font-black text-black active:scale-95"
            >
              <Save className="h-3.5 w-3.5" /> सेव करें
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
