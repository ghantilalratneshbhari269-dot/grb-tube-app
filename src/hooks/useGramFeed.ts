import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
} from 'firebase/firestore';
import { loadUserProfile, type GramPost } from '@/data/gram';
import { auth, db } from '@/lib/firebase';
import { read, write, STORAGE_KEYS } from '@/lib/localStore';

export type LikeMap = Record<string, { count: number; liked: boolean }>;
export type CommentMap = Record<string, GramPost['comments']>;
export type FollowMap = Record<string, boolean>;

// पुरानी डमी पोस्ट की IDs को साफ़ करने के लिए
const DUMMY_IDS = new Set(['p1', 'p2', 'p3', 'p4', 'p5', 'p6']);

export function useGramFeed() {
  const [posts, setPosts] = useState<GramPost[]>(() => {
    const saved = read<GramPost[]>(STORAGE_KEYS.posts, []);
    return Array.isArray(saved) ? saved.filter((post) => !DUMMY_IDS.has(post.id)) : [];
  });
  const [likes, setLikes] = useState<LikeMap>(() => read<LikeMap>(STORAGE_KEYS.likes, {}));
  const [comments, setComments] = useState<CommentMap>(() => read<CommentMap>(STORAGE_KEYS.comments, {}));
  const [follows, setFollows] = useState<FollowMap>(() => read<FollowMap>(STORAGE_KEYS.follows, {}));

  // लोकल बैकअप सेव करना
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

  // Firebase Firestore से सभी ऑनलाइन पोस्ट रीयल-टाइम में लाना
  useEffect(() => {
    const q = query(collection(db, 'posts'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty) return;
        const remotePosts: GramPost[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as GramPost;
          if (!DUMMY_IDS.has(data.id)) {
            remotePosts.push({ ...data, id: docSnap.id });
          }
        });
        if (remotePosts.length > 0) {
          setPosts(remotePosts);
        }
      },
      () => {
        // ऑफ़लाइन होने पर लोकल डेटा काम करता रहेगा
      }
    );
    return () => unsub();
  }, []);

  const addPost = useCallback(
    (caption: string, mediaKind: GramPost['mediaKind'], mediaUrl: string, poster: string | null) => {
      const profile = loadUserProfile();
      const id = `user-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
      const post: GramPost = {
        id,
        kind: 'user',
        author: profile.handle,
        location: 'GRB Gram',
        avatar: profile.avatar,
        mediaKind,
        mediaUrl,
        poster,
        caption,
        likes: 0,
        comments: [],
        createdAt: new Date().toISOString(),
      };
      setPosts((previous) => [post, ...previous]);

      // Firestore में भी ऑनलाइन सेव करना
      setDoc(doc(db, 'posts', id), {
        ...post,
        ownerUid: auth.currentUser?.uid ?? null,
      }).catch(() => {});
    },
    []
  );

  const deletePost = useCallback((id: string) => {
    setPosts((previous) => previous.filter((post) => post.id !== id));
    setComments((previous) => {
      const next = { ...previous };
      delete next[id];
      return next;
    });
    deleteDoc(doc(db, 'posts', id)).catch(() => {});
  }, []);

  const toggleLike = useCallback((id: string) => {
    setLikes((previous) => {
      const entry = previous[id] ?? { count: 0, liked: false };
      return { ...previous, [id]: { count: entry.count + (entry.liked ? -1 : 1), liked: !entry.liked } };
    });
  }, []);

  const addComment = useCallback((id: string, text: string) => {
    const profile = loadUserProfile();
    const comment = { id: `c-${Date.now()}`, author: profile.name, text };
    setComments((previous) => ({ ...previous, [id]: [...(previous[id] ?? []), comment] }));
  }, []);

  const toggleFollow = useCallback((author: string) => {
    setFollows((previous) => ({ ...previous, [author]: !previous[author] }));
  }, []);

  const likeCountFor = useCallback((post: GramPost) => post.likes + (likes[post.id]?.count ?? 0), [likes]);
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
