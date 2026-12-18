import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, RefreshCw, Sparkles, X } from 'lucide-react';

const REPO = 'ghantilalratneshbihari269-dot/grb-tube-app';
const VERSION_JSON_URLS = [
  `https://github.com/${REPO}/releases/latest/download/version.json`,
  `https://github.com/${REPO}/releases/download/latest-apk/version.json`,
];
const LATEST_RELEASE_API = `https://api.github.com/repos/${REPO}/releases/latest`;
const DEFAULT_APK_URL = `https://github.com/${REPO}/releases/latest/download/GRB-Tube-latest.apk`;

const RAW_BUILD = Number(import.meta.env.VITE_APP_BUILD_NUM || 0);
const CURRENT_BUILD = Number.isFinite(RAW_BUILD) && RAW_BUILD > 0 ? RAW_BUILD : 0;

function extractBuildNumber(text: string): number {
  if (!text) return 0;
  const tagMatch = text.match(/^v(\d+)$/i);
  if (tagMatch) return Number(tagMatch[1]);
  const buildMatch = text.match(/Build\s*#\s*(\d+)/i);
  if (buildMatch) return Number(buildMatch[1]);
  const anyVMatch = text.match(/\bv(\d+)\b/i);
  if (anyVMatch) return Number(anyVMatch[1]);
  return 0;
}

export default function UpdateBanner() {
  const [latestBuild, setLatestBuild] = useState<number | null>(null);
  const [apkUrl, setApkUrl] = useState<string>(DEFAULT_APK_URL);
  const [dismissed, setDismissed] = useState(false);
  const [checking, setChecking] = useState(false);
  const [statusNote, setStatusNote] = useState<string>('');
  const checkingRef = useRef(false);
  const noteTimerRef = useRef<number | null>(null);

  const showTempNote = useCallback((msg: string) => {
    setStatusNote(msg);
    if (noteTimerRef.current) window.clearTimeout(noteTimerRef.current);
    noteTimerRef.current = window.setTimeout(() => setStatusNote(''), 4000);
  }, []);

  const checkUpdate = useCallback(
    async (manual = false) => {
      if (checkingRef.current) return;
      checkingRef.current = true;
      setChecking(true);
      if (manual) setStatusNote('नया अपडेट जाँचा जा रहा है...');

      let remoteBuild = 0;
      let foundUrl = DEFAULT_APK_URL;

      // 1. सबसे पहले सीधे version.json (कोई API लिमिट नहीं)
      for (const url of VERSION_JSON_URLS) {
        if (remoteBuild > 0) break;
        try {
          const res = await fetch(`${url}?t=${Date.now()}`, { cache: 'no-store' });
          if (res.ok) {
            const data = (await res.json()) as { build?: number; apkUrl?: string };
            if (typeof data?.build === 'number' && Number.isFinite(data.build) && data.build > 0) {
              remoteBuild = data.build;
              foundUrl = data.apkUrl || DEFAULT_APK_URL;
            }
          }
        } catch {}
      }

      // 2. बैकअप: GitHub Releases Latest API
      if (remoteBuild === 0) {
        try {
          const res = await fetch(`${LATEST_RELEASE_API}?t=${Date.now()}`, {
            headers: { Accept: 'application/vnd.github+json' },
            cache: 'no-store',
          });
          if (res.ok) {
            const data = (await res.json()) as {
              tag_name?: string;
              name?: string;
              body?: string;
              assets?: Array<{ name?: string; browser_download_url?: string }>;
            };
            remoteBuild =
              extractBuildNumber(String(data?.tag_name || '')) ||
              extractBuildNumber(String(data?.name || '')) ||
              extractBuildNumber(String(data?.body || ''));
            const apkAsset = data?.assets?.find((a) =>
              String(a?.name || '').toLowerCase().endsWith('.apk')
            );
            if (apkAsset?.browser_download_url) {
              foundUrl = apkAsset.browser_download_url;
            }
          }
        } catch {}
      }

      checkingRef.current = false;
      setChecking(false);

      if (remoteBuild > 0) {
        setApkUrl(foundUrl);
      }

      if (remoteBuild > 0 && remoteBuild > CURRENT_BUILD) {
        setLatestBuild(remoteBuild);
        setDismissed(false);
        setStatusNote('');
      } else if (manual) {
        if (remoteBuild === 0) {
          showTempNote('अभी GitHub से जवाब नहीं मिला');
        } else {
          showTempNote(`आपका ऐप ताज़ा है (v${CURRENT_BUILD || remoteBuild})`);
        }
      }
    },
    [showTempNote]
  );

  useEffect(() => {
    void checkUpdate(false);
    const timer = window.setInterval(() => void checkUpdate(false), 180_000);
    return () => {
      window.clearInterval(timer);
      if (noteTimerRef.current) window.clearTimeout(noteTimerRef.current);
    };
  }, [checkUpdate]);

  return (
    <>
      {(!latestBuild || dismissed) && (
        <div className="pointer-events-none fixed bottom-20 right-3 z-[55] flex items-center gap-1.5">
          {statusNote && (
            <span className="rounded-full border border-white/10 bg-black/90 px-2.5 py-1 text-[10px] font-bold text-cyan-200 shadow-lg backdrop-blur-sm">
              {statusNote}
            </span>
          )}
          <button
            type="button"
            onClick={() => void checkUpdate(true)}
            title="नया अपडेट जाँचें"
            className="pointer-events-auto flex items-center gap-1 rounded-full border border-white/15 bg-[#121212]/90 px-2.5 py-1 text-[10px] font-bold text-zinc-200 shadow-lg backdrop-blur-sm transition hover:border-cyan-400/50 active:scale-95"
          >
            <RefreshCw className={`h-3 w-3 text-cyan-300 ${checking ? 'animate-spin' : ''}`} />
            <span>{CURRENT_BUILD > 0 ? `v${CURRENT_BUILD}` : 'अपडेट'}</span>
          </button>
        </div>
      )}

      {latestBuild && !dismissed && (
        <div className="fixed inset-x-3 bottom-20 z-[80] mx-auto max-w-md rounded-2xl border border-cyan-400/70 bg-[#0d161c]/95 p-3 shadow-2xl backdrop-blur-md">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cyan-400 text-black">
                <Sparkles className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-white">
                  GRB Tube का नया अपडेट (v{latestBuild}) आ गया है!
                </p>
                <p className="mt-0.5 text-[10px] text-zinc-300">
                  {CURRENT_BUILD > 0
                    ? `आपका वर्जन v${CURRENT_BUILD} है — नीचे दबाकर नया APK लें।`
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
