import type { FeedItem } from '@/lib/youtube';

export function computeUpNext(current: FeedItem, queue: FeedItem[]): FeedItem[] {
  const others = queue.filter((item) => item !== current);
  const sameChannel = others.filter((item) => item.channel === current.channel);
  const rest = others.filter((item) => item.channel !== current.channel);
  return [...sameChannel, ...rest];
}
