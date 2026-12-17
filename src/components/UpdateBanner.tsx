import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, RefreshCw, Sparkles, X } from 'lucide-react';

const REPO = 'ghantilalratneshbihari269-dot/grb-tube-app';
const VERSION_JSON_URL = `https://github.com/${REPO}/releases/download/latest-apk/version.json`;
const RELEASE_API = `https://api.github.com/repos/${REPO}/releases/tags/latest-apk`;
const ALL_RELEASES_API = `https://api.github.com/repos/${REPO}/releases?per_page=3`;
const DEFAULT_APK_URL = `https://github.com/${REPO}/releases/download/latest-apk/GRB-Tube-latest.apk`;
const CURRENT_BUILD = Number(import.meta.env.VITE_APP_BUILD_NUM || 0);
const CACHE_KEY = 'grb_update_check_cache_v3';

interface CachedRelease {
  build: number;
  apkUrl: string;
  checkedAt: number;
}

function readCache(): CachedRelease | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as CachedRelease) : null;
  } catch {
    return null;
  }
}

function writeCache(data: CachedRelease) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {}
}

function parseReleasePayload(data: {
  name?: string;
  body?: string;
  tag_name?: string;
  assets?: Array<{ name?: string; browser_download_url?: string }>;
}) {
  const text = `${data?.name || ''} ${data?.body || ''} ${data?.tag_name || ''}`;
  const match = text.match(/(?:Build\s*#|v)(\d+)/i);
  const buildNum = match ? Number(match[1]) : 0;
  const apkAsset = data?.assets?.find((a) => a.name?.toLowerCase().endsWith('.apk'));
  const url = apkAsset?.browser_download_url || DEFAULT_APK_URL;
  return { buildNum, url };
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
    if (noteTimerRef.current) {
      window.clearTimeout(noteTimerRef.current);
    }
    noteTimerRef.current = window.setTimeout(() => {
      setStatusNote('');
    }, 3500);
  }, []);

  const checkUpdate = useCallback(
    async (manual = false) => {
      if (checkingRef.current) return;

      const cached = readCache();
      if (!manual && cached && Date.now() - cached.checkedAt < 120_000) {
        if (cached.build > CURRENT_BUILD) {
          setLatestBuild(cached.build);
          setApkUrl(cached.apkUrl);
        }
        return;
      }

      checkingRef.current = true;
      setChecking(true);
      if (manual) setStatusNote('जाँच हो रही है...');

      let remoteBuild = 0;
      let foundUrl = DEFAULT_APK_URL;
      let rateLimited = false;

      // 1. पहले version.json डायरेक्ट चेक करें (बिना GitHub API लिमिट और बिना कैश के)
      try {
        const res = await fetch(`${VERSION_JSON_URL}?t=${Date.now()}`, { cache: 'no-store' });
        if (res.ok) {
          const data = (await res.json()) as { build?: number; apkUrl?: string };
          if (typeof data?.build === 'number' && data.build > 0) {
            remoteBuild = data.build;
            if (data.apkUrl) foundUrl = data.apkUrl;
          }
        }
      } catch {}

      // 2. बैकअप: GitHub Releases API (latest-apk)
      if (remoteBuild === 0) {
        try {
          const res = await fetch(`${RELEASE_API}?t=${Date.now()}`, {
            headers: { Accept: 'application/vnd.github+json' },
            cache: 'no-store',
          });
          if (res.status === 403 || res.status === 429) {
            rateLimited = true;
          } else if (res.ok) {
            const data = await res.json();
            const parsed = parseReleasePayload(data);
            remoteBuild = parsed.buildNum;
            foundUrl = parsed.url;
          }
        } catch {}
      }

      // 3. बैकअप: सभी हाल के Releases में सबसे नया वर्ज़न ढूँढें
      if (remoteBuild === 0 && !rateLimited) {
        try {
          const res = await fetch(`${ALL_RELEASES_API}&t=${Date.now()}`, {
            headers: { Accept: 'application/vnd.github+json' },
            cache: 'no-store',
          });
          if (res.status === 403 || res.status === 429) {
            rateLimited = true;
          } else if (res.ok) {
            const list = await res.json();
            if (Array.isArray(list) && list.length > 0) {
              const parsed = parseReleasePayload(list[0]);
              remoteBuild = parsed.buildNum;
              foundUrl = parsed.url;
            }
          }
        } catch {}
      }

      checkingRef.current = false;
      setChecking(false);

      if (remoteBuild > 0) {
        writeCache({ build: remoteBuild, apkUrl: foundUrl, checkedAt: Date.now() });
        setApkUrl(foundUrl);
      }

      if (remoteBuild > 0 && remoteBuild > CURRENT_BUILD) {
        setLatestBuild(remoteBuild);
        setDismissed(false);
        setStatusNote('');
      } else if (manual) {
        if (rateLimited) {
          showTempNote('GitHub व्यस्त है — 2 मिनट बाद जाँचें');
        } else if (remoteBuild === 0) {
          showTempNote('अभी कोई नया रिलीज नहीं मिला');
        } else {
          showTempNote(`आपका ऐप ताज़ा है (v${CURRENT_BUILD || remoteBuild})`);
        }
      }
    },
    [showTempNote]
  );

  useEffect(() => {
    void checkUpdate(false);
    const timer = window.setInterval(() => {
      void checkUpdate(false);
    }, 300_000);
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
