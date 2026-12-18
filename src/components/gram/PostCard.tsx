import { useState } from 'react';
import { Bookmark, Heart, MessageCircle, MoreHorizontal, Send, User, UserCheck, UserPlus } from 'lucide-react';
import CommentModal from '@/components/gram/CommentModal';
import HeartBurst from '@/components/gram/HeartBurst';
import type { GramPost } from '@/data/gram';
import { useGramFeed } from '@/hooks/useGramFeed';

interface PostCardProps {
  post: GramPost;
  feed: ReturnType<typeof useGramFeed>;
}

function formatCount(value: number): string {
  return value >= 1000 ? `${(value / 1000).toFixed(1).replace(/\.0$/, '')}K` : String(value);
}

export default function PostCard({ post, feed }: PostCardProps) {
  const [burstKey, setBurstKey] = useState(0);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [shared, setShared] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [mediaFailed, setMediaFailed] = useState(false);

  const liked = feed.isLiked(post.id);
  const likeCount = feed.likeCountFor(post);
  const commentList = feed.commentsFor(post.id);
  const following = feed.isFollowing(post.author);
  const isOwnPost = post.kind === 'user';

  const likePost = () => {
    if (!liked) feed.toggleLike(post.id);
    setBurstKey((key) => key + 1);
  };

  const handleShare = async () => {
    const text = `${post.author}: ${post.caption}`;
    try {
      if (navigator.share) await navigator.share({ title: 'GRB Gram', text });
      else await navigator.clipboard.writeText(text);
    } catch {
      return;
    }
    setShared(true);
    window.setTimeout(() => setShared(false), 1800);
  };

  const safePoster = post.poster && !post.poster.startsWith('blob:') ? post.poster : undefined;

  return (
    <article className="bg-[#0d0d0d]">
      <header className="flex items-center justify-between px-3 py-2.5">
        <div className="flex items-center gap-2.5">
          <div className="rounded-full bg-gradient-to-tr from-amber-400 via-pink-500 to-cyan-400 p-[2px]">
            {post.avatar && !avatarFailed ? (
              <img
                src={post.avatar}
                alt=""
                onError={() => setAvatarFailed(true)}
                className="h-8 w-8 rounded-full border-2 border-[#0d0d0d] object-cover"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#0d0d0d] bg-zinc-800 text-zinc-300">
                <User className="h-4 w-4" />
              </div>
            )}
          </div>
          <div>
            <p className="text-xs font-bold text-white">{post.author}</p>
            <p className="text-[10px] text-zinc-400">{post.location}</p>
          </div>
          {!isOwnPost && (
            <button
              type="button"
              onClick={() => feed.toggleFollow(post.author)}
              aria-pressed={following}
              className={`ml-1 flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold transition active:scale-95 ${
                following ? 'bg-zinc-800 text-zinc-300' : 'bg-cyan-400 text-black hover:bg-cyan-300'
              }`}
            >
              {following ? (
                <>
                  <UserCheck className="h-3 w-3" /> फ़ॉलोइंग
                </>
              ) : (
                <>
                  <UserPlus className="h-3 w-3" /> फ़ॉलो
                </>
              )}
            </button>
          )}
        </div>
        {isOwnPost ? (
          <button
            type="button"
            onClick={() => feed.deletePost(post.id)}
            aria-label="Delete post"
            className="rounded-full p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-red-400"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        ) : (
          <button type="button" aria-label="More options" className="rounded-full p-1.5 text-zinc-400 hover:bg-white/10">
            <MoreHorizontal className="h-4 w-4" />
          </button>
        )}
      </header>

      <div className="relative aspect-square w-full overflow-hidden bg-zinc-900">
        {post.mediaKind === 'video' && (
          <video
            src={post.mediaUrl}
            poster={safePoster}
            controls
            playsInline
            preload="metadata"
            onDoubleClick={likePost}
            className="h-full w-full bg-black object-contain"
          />
        )}
        {post.mediaKind === 'image' && (
          <button type="button" onClick={likePost} className="block h-full w-full">
            {!mediaFailed ? (
              <img
                src={post.mediaUrl}
                alt=""
                onError={() => setMediaFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-zinc-900 text-xs text-zinc-500">
                इमेज लोड नहीं हुई
              </div>
            )}
          </button>
        )}
        {post.mediaKind === 'audio' && (
          <div className="relative flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#1f1a0c] via-[#111] to-[#0a1a1f]">
            {safePoster && (
              <img src={safePoster} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />
            )}
            <span className="relative rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-bold text-amber-300">
              ऑडियो प्रीव्यू
            </span>
            <audio src={post.mediaUrl} controls preload="metadata" className="relative w-[85%]" />
          </div>
        )}
        {post.kind === 'reel' && (
          <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur">
            Reel
          </span>
        )}
        {post.kind === 'concert' && (
          <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-full bg-red-600/90 px-2 py-0.5 text-[10px] font-bold text-white">
            LIVE
          </span>
        )}
        {burstKey > 0 && <HeartBurst key={burstKey} />}
      </div>

      <div className="space-y-2 px-3 pb-4 pt-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => feed.toggleLike(post.id)}
              aria-label={liked ? 'Unlike' : 'Like'}
              aria-pressed={liked}
              className="transition active:scale-75"
            >
              <Heart
                className={`h-6 w-6 transition-transform duration-200 ${
                  liked ? 'scale-110 fill-pink-500 text-pink-500' : 'text-white hover:text-zinc-300'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => setCommentsOpen(true)}
              aria-label="Comments"
              className="text-white transition hover:text-zinc-300 active:scale-90"
            >
              <MessageCircle className="h-6 w-6" />
            </button>
            <button
              type="button"
              onClick={handleShare}
              aria-label="Share"
              className={`transition active:scale-90 ${shared ? 'text-cyan-300' : 'text-white hover:text-zinc-300'}`}
            >
              <Send className="h-6 w-6" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setSaved((value) => !value)}
            aria-label={saved ? 'Remove from saved' : 'Save'}
            aria-pressed={saved}
            className="transition active:scale-90"
          >
            <Bookmark className={`h-6 w-6 transition ${saved ? 'fill-amber-400 text-amber-400' : 'text-white'}`} />
          </button>
        </div>

        <p className="text-xs font-bold text-white">{formatCount(likeCount)} likes</p>
        <p className="text-xs leading-relaxed text-zinc-300">
          <span className="mr-1.5 font-bold text-white">{post.author}</span>
          {post.caption}
        </p>
        <button
          type="button"
          onClick={() => setCommentsOpen(true)}
          className="text-xs text-zinc-500 transition hover:text-zinc-300"
        >
          {commentList.length > 0 ? `सभी ${commentList.length} टिप्पणियाँ देखें` : 'पहली टिप्पणी करें'}
        </button>
      </div>

      <CommentModal
        open={commentsOpen}
        comments={commentList}
        onAdd={(text) => feed.addComment(post.id, text)}
        onClose={() => setCommentsOpen(false)}
      />
    </article>
  );
}

