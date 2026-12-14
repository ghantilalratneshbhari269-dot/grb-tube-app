import { useEffect, useState, type FormEvent } from 'react';
import { Send, X } from 'lucide-react';
import type { GramComment } from '@/data/gram';

interface CommentModalProps {
  open: boolean;
  comments: GramComment[];
  onAdd: (text: string) => void;
  onClose: () => void;
}

export default function CommentModal({ open, comments, onAdd, onClose }: CommentModalProps) {
  const [draft, setDraft] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    onAdd(text);
    setDraft('');
  };

  return (
    <div className="absolute inset-0 z-50 flex items-end bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="टिप्पणियाँ"
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[70%] w-full flex-col rounded-t-2xl border-t border-[#2a2a2a] bg-[#141414] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#262626] px-4 py-3">
          <h3 className="text-sm font-bold text-white">टिप्पणियाँ</h3>
          <button type="button" onClick={onClose} aria-label="Close comments" className="rounded-full p-1 text-zinc-400 hover:bg-white/10 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <ul className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
          {comments.length === 0 && <li className="py-6 text-center text-xs text-zinc-500">अभी कोई टिप्पणी नहीं। पहली टिप्पणी आप करें।</li>}
          {comments.map((comment) => (
            <li key={comment.id} className="text-xs leading-relaxed text-zinc-300">
              <span className="mr-1.5 font-bold text-white">{comment.author}</span>
              {comment.text}
            </li>
          ))}
        </ul>

        <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-[#262626] px-4 py-3">
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="टिप्पणी लिखें..."
            maxLength={200}
            className="min-w-0 flex-1 rounded-full bg-[#0c0c0c] px-4 py-2 text-xs text-white placeholder-zinc-500 outline-none ring-1 ring-transparent focus:ring-cyan-400/50"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            aria-label="Post comment"
            className="rounded-full bg-cyan-400 p-2 text-black transition hover:bg-cyan-300 disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
