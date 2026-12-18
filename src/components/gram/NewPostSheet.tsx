import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Film, Image as ImageIcon, Music, Upload, X } from 'lucide-react';
import type { MediaKind } from '@/data/gram';

interface NewPostSheetProps {
  open: boolean;
  onClose: () => void;
  onCreated: (caption: string, mediaKind: MediaKind, mediaUrl: string, poster: string | null) => void;
}

const MAX_MEDIA_BYTES = 8 * 1024 * 1024;
const MAX_CAPTION_LENGTH = 280;

function acceptFor(kind: MediaKind): string {
  if (kind === 'image') return 'image/jpeg,image/png,image/webp,image/gif';
  if (kind === 'audio') return 'audio/mpeg,audio/mp4,audio/wav,audio/webm,audio/ogg';
  return 'video/mp4,video/webm,video/quicktime';
}

export default function NewPostSheet({ open, onClose, onCreated }: NewPostSheetProps) {
  const [mediaKind, setMediaKind] = useState<MediaKind>('image');
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (mediaUrl?.startsWith('blob:')) URL.revokeObjectURL(mediaUrl);
    };
  }, [mediaUrl]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const trimmedCaption = caption.trim();
  const canSubmit = mediaUrl !== null && trimmedCaption.length > 0;

  const handleFileChange = (selected: File | undefined) => {
    setError(null);
    if (!selected) return;
    if (selected.size > MAX_MEDIA_BYTES) {
      setError('फ़ाइल 8 MB से छोटी होनी चाहिए');
      return;
    }
    if (mediaUrl?.startsWith('blob:')) URL.revokeObjectURL(mediaUrl);
    setMediaUrl(URL.createObjectURL(selected));
  };

  const publishPost = () => {
    if (!canSubmit || !mediaUrl) return;
    onCreated(trimmedCaption, mediaKind, mediaUrl, null);
    setMediaUrl(null);
    setCaption('');
    onClose();
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    publishPost();
  };

  const kinds: { id: MediaKind; label: string; icon: typeof Film }[] = [
    { id: 'image', label: 'फ़ोटो', icon: ImageIcon },
    { id: 'audio', label: 'ऑडियो', icon: Music },
    { id: 'video', label: 'वीडियो', icon: Film },
  ];

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center bg-black/90 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="नई पोस्ट"
        onClick={(event) => event.stopPropagation()}
        className="flex h-dvh w-full max-w-md flex-col bg-[#101010] shadow-2xl"
      >
        {/* सबसे ऊपर फिक्स्ड हेडर: बाएँ बंद (X), बीच में 'नई पोस्ट', दाएँ 'पोस्ट करें / OK' */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#262626] bg-[#141414] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-full bg-[#222222] p-1.5 text-zinc-300 transition hover:bg-white/15 hover:text-white active:scale-95"
            >
              <X className="h-4 w-4" />
            </button>
            <h3 className="text-sm font-bold text-white">नई पोस्ट</h3>
          </div>

          <button
            type="button"
            onClick={publishPost}
            disabled={!canSubmit}
            className="rounded-full bg-gradient-to-r from-amber-400 to-cyan-400 px-4 py-1.5 text-xs font-black text-black shadow-md shadow-cyan-500/20 transition hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
          >
            OK / पोस्ट करें
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto px-4 pb-10 pt-4">
          <div className="flex gap-2">
            {kinds.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setMediaKind(id);
                  if (mediaUrl?.startsWith('blob:')) URL.revokeObjectURL(mediaUrl);
                  setMediaUrl(null);
                }}
                aria-pressed={mediaKind === id}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-[11px] font-bold transition active:scale-95 ${
                  mediaKind === id
                    ? 'bg-gradient-to-r from-amber-400 to-cyan-400 text-black'
                    : 'border border-[#333] bg-[#1c1c1c] text-zinc-300'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          <input
            ref={inputRef}
            type="file"
            accept={acceptFor(mediaKind)}
            className="hidden"
            onChange={(event) => {
              handleFileChange(event.target.files?.[0]);
              event.target.value = '';
            }}
          />

          {mediaUrl ? (
            <div className="relative overflow-hidden rounded-xl bg-black">
              {mediaKind === 'video' && (
                <video
                  src={mediaUrl}
                  controls
                  playsInline
                  preload="metadata"
                  className="max-h-64 w-full object-contain"
                />
              )}
              {mediaKind === 'image' && (
                <img src={mediaUrl} alt="" className="max-h-64 w-full object-contain" />
              )}
              {mediaKind === 'audio' && <audio src={mediaUrl} controls className="w-full p-3" />}
              <button
                type="button"
                onClick={() => setMediaUrl(null)}
                className="absolute right-2 top-2 rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-black"
              >
                बदलें
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-600 bg-[#0c0c0c] px-4 py-10 text-center transition hover:border-cyan-400/60 hover:bg-cyan-400/5"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-cyan-400/15 text-cyan-300">
                <Upload className="h-5 w-5" />
              </span>
              <span className="text-sm font-bold text-white">
                {mediaKind === 'image' ? 'फ़ोटो चुनें' : mediaKind === 'audio' ? 'ऑडियो चुनें' : 'वीडियो चुनें'}
              </span>
              <span className="flex items-center gap-1 text-[11px] text-zinc-500">
                8 MB तक, डिवाइस और ऑनलाइन सेव होगा
              </span>
            </button>
          )}

          <div>
            <label htmlFor="gram-caption" className="mb-1.5 block text-xs font-bold text-zinc-300">
              कैप्शन
            </label>
            <textarea
              id="gram-caption"
              value={caption}
              onChange={(event) => setCaption(event.target.value.slice(0, MAX_CAPTION_LENGTH))}
              rows={3}
              placeholder="इस पोस्ट के बारे में लिखें..."
              className="w-full resize-none rounded-xl bg-[#0c0c0c] px-3 py-2.5 text-xs leading-relaxed text-white placeholder-zinc-500 outline-none ring-1 ring-[#262626] transition focus:ring-cyan-400/60"
            />
            <p className="mt-1 text-right text-[10px] text-zinc-500">
              {caption.length}/{MAX_CAPTION_LENGTH}
            </p>
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={!canSubmit}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-amber-400 to-cyan-400 px-5 py-3 text-sm font-black text-black shadow-lg shadow-cyan-500/20 transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
          >
            पोस्ट करें
          </button>
        </form>
      </div>
    </div>
  );
}
