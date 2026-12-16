import { useEffect, useState } from 'react';
import { Download, RefreshCw, Sparkles, X } from 'lucide-react';

const REPO = 'ghantilalratneshbihari269-dot/grb-tube-app';
const VERSION_JSON_URL = `https://github.com/${REPO}/releases/download/latest-apk/version.json`;
const RELEASE_API = `https://api.github.com/repos/${REPO}/releases/tags/latest-apk`;
const DEFAULT_APK_URL = `https://github.com/${REPO}/releases/download/latest-apk/GRB-Tube-latest.apk`;
const CURRENT_BUILD = Number(import.meta.env.VITE_APP_BUILD_NUM || 0);

export default function UpdateBanner() {
  const [latestBuild, setLatestBuild] = useState<number | null>(null);
  const [apkUrl, setApkUrl] = useState<string>(DEFAULT_APK_URL);
  const [dismissed, setDismissed] = useState(false);
  const [checking, setChecking] = useState(false);
  const [statusNote, setStatusNote] = useState<string>('');

  const checkUpdate = async (manual = false) => {
    if (checking) return;
    setChecking(true);
    if (manual) setStatusNote('जाँच हो रही है...');

    let remoteBuild = 0;
    let foundUrl = DEFAULT_APK_URL;

    // 1. Try direct version.json first (no API rate limit)
    try {
      const vRes = await fetch(`${VERSION_JSON_URL}?t=${Date.now()}`, { cache: 'no-store' });
      if (vRes.ok) {
        const vData = (await vRes.json()) as { build?: number; apkUrl?: string };
        if (typeof vData.build === 'number' && vData.build > 0) {
          remoteBuild = vData.build;
        }
        if (typeof vData.apkUrl === 'string' && vData.apkUrl) {
          foundUrl = vData.apkUrl;
        }
      }
    } catch {
      // fallback to GitHub API
    }

    // 2. Fallback to GitHub Release API
    if (remoteBuild === 0) {
      try {
        const res = await fetch(`${RELEASE_API}?t=${Date.now()}`, {
          headers: { Accept: 'application/vnd.github+json' },
          cache: 'no-store',
        });
        if (res.ok) {
          const data = (await res.json()) as {
            name?: string;
            body?: string;
            assets?: Array<{ name?: string; browser_download_url?: string }>;
          };
          const text = `${data?.name || ''} ${data?.body || ''}`;
          const match = text.match(/Build\s*#(\d+)/i);
          remoteBuild = match ? Number(match[1]) : 0;

          const apkAsset = data?.assets?.find((a) => a.name?.endsWith('.apk'));
          if (apkAsset?.browser_download_url) {
            foundUrl = apkAsset.browser_download_url;
          }
        }
      } catch {
        // ignore offline
      }
    }

    setApkUrl(foundUrl);
    setChecking(false);

    if (remoteBuild > 0 && remoteBuild > CURRENT_BUILD) {
      setLatestBuild(remoteBuild);
      setDismissed(false);
      setStatusNote('');
    } else if (manual) {
      if (remoteBuild === 0) {
        setStatusNote('नेटवर्क या GitHub से संपर्क नहीं हो पाया');
      } else {
        setStatusNote(`आपका ऐप ताज़ा है (Build #${CURRENT_BUILD || remoteBuild})`);
      }
      setTimeout(() => setStatusNote(''), 3500);
    }
  };

  useEffect(() => {
    void checkUpdate(false);
    const timer = setInterval(() => {
      void checkUpdate(false);
    }, 25000);
    return () => clearInterval(timer);
  }, []);

  return (
    <>
      {/* Manual check pill always accessible near top-right */}
      {(!latestBuild || dismissed) && (
        <div className="pointer-events-none fixed right-3 top-14 z-[70] flex items-center gap-1.5">
          {statusNote && (
            <span className="rounded-full bg-black/85 px-2.5 py-1 text-[10px] font-bold text-cyan-200 shadow backdrop-blur-sm">
              {statusNote}
            </span>
          )}
          <button
            type="button"
            onClick={() => void checkUpdate(true)}
            title="नया अपडेट जाँचें"
            className="pointer-events-auto flex items-center gap-1 rounded-full border border-white/15 bg-black/65 px-2.5 py-1 text-[10px] font-bold text-zinc-200 shadow backdrop-blur-sm active:scale-95"
          >
            <RefreshCw className={`h-3 w-3 text-cyan-300 ${checking ? 'animate-spin' : ''}`} />
            <span>{CURRENT_BUILD > 0 ? `v${CURRENT_BUILD}` : 'अपडेट'}</span>
          </button>
        </div>
      )}

      {latestBuild && !dismissed && (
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
              onClick={() => void checkUpdate(true)}
              className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-[10px] font-bold text-zinc-200 active:scale-95"
            >
              <RefreshCw className={`h-3 w-3 ${checking ? 'animate-spin' : ''}`} /> री-चेक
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
      )}
    </>
  );
}
