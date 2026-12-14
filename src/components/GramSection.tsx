import { useCallback, useState } from 'react';
import { Plus } from 'lucide-react';
import PostCard from '@/components/gram/PostCard';
import NewPostSheet from '@/components/gram/NewPostSheet';
import StoryBar from '@/components/gram/StoryBar';
import { useGramFeed } from '@/hooks/useGramFeed';

export default function GramSection() {
  const feed = useGramFeed();
  const [composerOpen, setComposerOpen] = useState(false);
  const closeComposer = useCallback(() => setComposerOpen(false), []);

  return (
    <div className="pb-4">
      <StoryBar />
      <div className="flex items-center justify-between px-3 py-3">
        <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">आपकी क्लिप्स</p>
        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-400 to-cyan-400 px-3.5 py-1.5 text-xs font-bold text-black shadow-md shadow-cyan-500/20 transition hover:brightness-110 active:scale-95"
        >
          <Plus className="h-3.5 w-3.5" /> नई पोस्ट
        </button>
      </div>
      <div className="divide-y divide-[#1f1f1f]">
        {feed.posts.map((post) => (
          <PostCard key={post.id} post={post} feed={feed} />
        ))}
        {feed.posts.length === 0 && (
          <p className="px-3 py-8 text-center text-xs text-zinc-500">अभी कोई पोस्ट नहीं। नई पोस्ट बनाकर शुरुआत करें।</p>
        )}
      </div>
      <NewPostSheet open={composerOpen} onClose={closeComposer} onCreated={feed.addPost} />
    </div>
  );
}
