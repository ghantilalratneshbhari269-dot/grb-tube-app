import { useEffect, useState } from 'react';
import { Download, RefreshCw, Sparkles, X } from 'lucide-react';

const REPO = 'ghantilalratneshbihari269-dot/grb-tube-app';
const RELEASE_API = `https://api.github.com/repos/${REPO}/releases/tags/latest-apk`;
const DEFAULT_APK_URL = `https://github.com/${REPO}/releases/download/latest-apk/GRB-Tube-latest.apk`;
const CURRENT_BUILD = Number(import.meta.env.VITE_APP_BUILD_NUM || 0);

export default function UpdateBanner() {
  const [latestBuild, setLatestBuild] = useState<number | null>(null);
  const [apkUrl, setApkUrl] = useState<string>(DEFAULT_APK_URL);
  const [dismissed, setDismissed] = useState(false);

  const checkUpdate = async () => {
    try {
      const res = await fetch(`${RELEASE_API}?t=${Date.now()}`, {
        headers: { Accept: 'application/vnd.github+json' },
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        name?: string;
        body?: string;
        assets?: Array<{ name?: string; browser_download_url?: string }>;
      };

      const text = `${data?.name || ''} ${data?.body || ''}`;
      const match = text.match(/Build\s*#(\d+)/i);
      const remoteBuild = match ? Number(match[1]) : 0;

      const apkAsset = data?.assets?.find((a) => a.name?.endsWith('.apk'));
      if (apkAsset?.browser_download_url) {
        setApkUrl(apkAsset.browser_download_url);
      }

      if (remoteBuild > 0 && remoteBuild > CURRENT_BUILD) {
        setLatestBuild(remoteBuild);
      }
    } catch {
      // ignore offline
    }
  };

  useEffect(() => {
    void checkUpdate();
    const timer = setInterval(() => {
      void checkUpdate();
    }, 25000);
    return () => clearInterval(timer);
  }, []);

  if (!latestBuild || dismissed) return null;

  return (
    <div className="fixed inset-x-3 top-14 z-[80] mx-auto max-w-md rounded-2xl border border-cyan-400/70 bg-[#0d161c]/95 p-3 shadow-2xl backdrop-blur-md">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cyan-400 text-black">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-extrabold text-white">
              GRB Tube का नया अपडेट (Build #{latestBuild}) आ गया है!
            </p>
            <p className="mt-0.5 text-[10px] text-zinc-300">
              {CURRENT_BUILD > 0
                ? `आपका वर्जन Build #${CURRENT_BUILD} है — नीचे दबाकर नया APK लें।`
                : 'नया वर्जन तैयार है — नीचे दबाकर डाउनलोड करें।'}
            </p>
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

      <div className="mt-2.5 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => void checkUpdate()}
          className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-[10px] font-bold text-zinc-200 active:scale-95"
        >
          <RefreshCw className="h-3 w-3" /> री-चेक
        </button>
        <a
          href={apkUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 px-4 py-1.5 text-[11px] font-black text-black shadow-md transition active:scale-95"
        >
          <Download className="h-3.5 w-3.5" />
          अभी अपडेट करें
        </a>
      </div>
    </div>
  );
}
