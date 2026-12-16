import { useEffect, useState } from 'react';
import { Download, Sparkles, X } from 'lucide-react';

const REPO = 'ghantilalratneshbihari269-dot/grb-tube-app';
const CURRENT_BUILD_ID = (import.meta.env.VITE_APP_BUILD_ID as string | undefined) || '';

export default function UpdateBanner() {
  const [updateUrl, setUpdateUrl] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let active = true;

    const checkForApkUpdate = async () => {
      try {
        const res = await fetch(`https://api.github.com/repos/${REPO}/releases/tags/latest-apk`, {
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = await res.json();
        const latestSha = String(data?.body || '').trim();
        const asset = Array.isArray(data?.assets)
          ? data.assets.find((a: { name?: string }) => a.name?.endsWith('.apk'))
          : null;
        const downloadUrl =
          asset?.browser_download_url ||
          `https://github.com/${REPO}/releases/download/latest-apk/GRB-Tube-latest.apk`;

        if (!active || !latestSha) return;

        // If this APK was built from an older commit than the latest release, prompt immediately
        if (CURRENT_BUILD_ID && latestSha !== CURRENT_BUILD_ID) {
          setUpdateUrl(downloadUrl);
        }
      } catch {
        // Ignore offline errors
      }
    };

    void checkForApkUpdate();
    const timer = setInterval(checkForApkUpdate, 25000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  if (!updateUrl || dismissed) return null;

  return (
    <div className="fixed inset-x-3 top-14 z-[80] mx-auto max-w-md rounded-2xl border border-cyan-400/50 bg-[#0d161c]/95 p-3 shadow-2xl backdrop-blur-md">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cyan-400 text-black">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-extrabold text-white">GRB Tube का नया अपडेट आ गया है!</p>
            <p className="mt-0.5 text-[10px] text-zinc-300">नया वर्जन तैयार है — एक टैप में डाउनलोड करके अपडेट करें।</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Close update alert"
          className="rounded-full p-1 text-zinc-400 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-2.5 flex justify-end">
        <a
          href={updateUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 px-4 py-1.5 text-[11px] font-black text-black shadow-md transition active:scale-95"
        >
          <Download className="h-3.5 w-3.5" />
          अभी अपडेट करें (Download APK)
        </a>
      </div>
    </div>
  );
}
