import { useCallback, useEffect, useState } from 'react';
import { CURRENT_USER, SEED_POSTS, type GramPost } from '@/data/gram';
import { read, write, STORAGE_KEYS } from '@/lib/localStore';

export type LikeMap = Record<string, { count: number; liked: boolean }>;
export type CommentMap = Record<string, GramPost['comments']>;
export type FollowMap = Record<string, boolean>;

export function useGramFeed() {
  const [posts, setPosts] = useState<GramPost[]>(() => {
    const saved = read<GramPost[]>(STORAGE_KEYS.posts, []);
    return saved.length > 0 ? saved : SEED_POSTS;
  });
  const [likes, setLikes] = useState<LikeMap>(() => read<LikeMap>(STORAGE_KEYS.likes, {}));
  const [comments, setComments] = useState<CommentMap>(() => read<CommentMap>(STORAGE_KEYS.comments, {}));
  const [follows, setFollows] = useState<FollowMap>(() => read<FollowMap>(STORAGE_KEYS.follows, {}));

  useEffect(() => {
    write(STORAGE_KEYS.posts, posts);
  }, [posts]);
  useEffect(() => {
    write(STORAGE_KEYS.likes, likes);
  }, [likes]);
  useEffect(() => {
    write(STORAGE_KEYS.comments, comments);
  }, [comments]);
  useEffect(() => {
    write(STORAGE_KEYS.follows, follows);
  }, [follows]);

  const addPost = useCallback((caption: string, mediaKind: GramPost['mediaKind'], mediaUrl: string, poster: string | null) => {
    const post: GramPost = {
      id: `user-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
      kind: 'user',
      author: CURRENT_USER.handle,
      location: 'GRB Gram',
      avatar: CURRENT_USER.avatar,
      mediaKind,
      mediaUrl,
      poster,
      caption,
      likes: 0,
      comments: [],
      createdAt: new Date().toISOString(),
    };
    setPosts((previous) => [post, ...previous]);
  }, []);

  const deletePost = useCallback((id: string) => {
    setPosts((previous) => previous.filter((post) => post.id !== id));
    setComments((previous) => {
      const next = { ...previous };
      delete next[id];
      return next;
    });
  }, []);

  const toggleLike = useCallback((id: string) => {
    setLikes((previous) => {
      const entry = previous[id] ?? { count: 0, liked: false };
      return { ...previous, [id]: { count: entry.count + (entry.liked ? -1 : 1), liked: !entry.liked } };
    });
  }, []);

  const addComment = useCallback((id: string, text: string) => {
    const comment = { id: `c-${Date.now()}`, author: CURRENT_USER.name, text };
    setComments((previous) => ({ ...previous, [id]: [...(previous[id] ?? []), comment] }));
  }, []);

  const toggleFollow = useCallback((author: string) => {
    setFollows((previous) => ({ ...previous, [author]: !previous[author] }));
  }, []);

  const likeCountFor = useCallback(
    (post: GramPost) => post.likes + (likes[post.id]?.count ?? 0),
    [likes]
  );

  const isLiked = useCallback((id: string) => likes[id]?.liked ?? false, [likes]);
  const commentsFor = useCallback((id: string) => comments[id] ?? [], [comments]);
  const isFollowing = useCallback((author: string) => follows[author] ?? false, [follows]);

  return {
    posts,
    addPost,
    deletePost,
    toggleLike,
    addComment,
    toggleFollow,
    likeCountFor,
    isLiked,
    commentsFor,
    isFollowing,
  };
}
