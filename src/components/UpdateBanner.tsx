import { useEffect, useState } from 'react';
import { Download, Sparkles, X } from 'lucide-react';

const REPO = 'ghantilalratneshbihari269-dot/grb-tube-app';
const VERSION_JSON_URL = `https://github.com/${REPO}/releases/download/latest-apk/version.json`;
const DEFAULT_APK_URL = `https://github.com/${REPO}/releases/download/latest-apk/GRB-Tube-latest.apk`;
const CURRENT_BUILD = Number(import.meta.env.VITE_APP_BUILD_NUM || 0);

export default function UpdateBanner() {
  const [latestBuild, setLatestBuild] = useState<number | null>(null);
  const [apkUrl, setApkUrl] = useState<string>(DEFAULT_APK_URL);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let active = true;

    const checkUpdate = async () => {
      try {
        const res = await fetch(`${VERSION_JSON_URL}?t=${Date.now()}`, {
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = (await res.json()) as { build?: number; apkUrl?: string };
        const remoteBuild = Number(data?.build || 0);

        if (!active || !remoteBuild) return;
        if (CURRENT_BUILD > 0 && remoteBuild > CURRENT_BUILD) {
          setLatestBuild(remoteBuild);
          if (data?.apkUrl) setApkUrl(data.apkUrl);
        }
      } catch {
        // Ignore offline errors
      }
    };

    void checkUpdate();
    const timer = setInterval(checkUpdate, 20000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  if (!latestBuild || dismissed) return null;

  return (
    <div className="fixed inset-x-3 top-14 z-[80] mx-auto max-w-md rounded-2xl border border-cyan-400/60 bg-[#0d161c]/95 p-3 shadow-2xl backdrop-blur-md">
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
              अभी आपका वर्जन Build #{CURRENT_BUILD} है — नीचे दबाकर नया APK डाउनलोड करें।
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

      <div className="mt-2.5 flex justify-end">
        <a
          href={apkUrl}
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
