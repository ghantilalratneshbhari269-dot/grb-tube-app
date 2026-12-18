import { useEffect, useState, type ChangeEvent } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  RecaptchaVerifier,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signOut,
  type ConfirmationResult,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import {
  Download,
  Edit3,
  Film,
  Image as ImageIcon,
  LogIn,
  LogOut,
  Mail,
  Music,
  Phone,
  RefreshCw,
  Save,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import BrandLogo from '@/components/BrandLogo';
import { loadUserProfile, saveUserProfile, type GramUserProfile } from '@/data/gram';
import { useGramFeed } from '@/hooks/useGramFeed';
import { useStudioSongs } from '@/hooks/useStudioSongs';
import { auth, db } from '@/lib/firebase';

const REPO = 'ghantilalratneshbihari269-dot/grb-tube-app';
const LATEST_RELEASE_API = `https://api.github.com/repos/${REPO}/releases/latest`;
const RELEASES_LIST_API = `https://api.github.com/repos/${REPO}/releases?per_page=1`;
const VERSION_JSON_URLS = [
  `https://github.com/${REPO}/releases/latest/download/version.json`,
  `https://github.com/${REPO}/releases/download/latest-apk/version.json`,
];
const DEFAULT_APK_URL = `https://github.com/${REPO}/releases/latest/download/GRB-Tube-latest.apk`;
const RAW_BUILD = Number(import.meta.env.VITE_APP_BUILD_NUM || 0);
const CURRENT_BUILD = Number.isFinite(RAW_BUILD) && RAW_BUILD > 0 ? RAW_BUILD : 0;

interface GithubReleaseData {
  tag_name?: string;
  name?: string;
  body?: string;
  assets?: Array<{ name?: string; browser_download_url?: string }>;
}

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

function parseRelease(data: GithubReleaseData): { build: number; url: string } {
  const build =
    extractBuildNumber(String(data?.tag_name || '')) ||
    extractBuildNumber(String(data?.name || '')) ||
    extractBuildNumber(String(data?.body || ''));
  const apkAsset = data?.assets?.find((a) => String(a?.name || '').toLowerCase().endsWith('.apk'));
  return {
    build,
    url: apkAsset?.browser_download_url || DEFAULT_APK_URL,
  };
}

declare global {
  interface Window {
    recaptchaVerifier?: RecaptchaVerifier;
  }
}

export default function ProfileSection() {
  const { songs } = useStudioSongs();
  const feed = useGramFeed();

  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<GramUserProfile>(() => loadUserProfile());
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<GramUserProfile>(profile);
  const [saving, setSaving] = useState(false);

  const [updateChecking, setUpdateChecking] = useState(false);
  const [latestBuild, setLatestBuild] = useState<number | null>(null);
  const [apkUrl, setApkUrl] = useState<string>(DEFAULT_APK_URL);
  const [updateMsg, setUpdateMsg] = useState<string>('');

  const [authOpen, setAuthOpen] = useState(false);
  const [authTab, setAuthTab] = useState<'email' | 'phone'>('email');
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFbUser(user);
      if (user) {
        try {
          const snap = await getDoc(doc(db, 'users', user.uid));
          if (snap.exists()) {
            const data = snap.data() as GramUserProfile;
            setProfile(data);
            saveUserProfile(data);
          }
        } catch {
          return;
        }
      }
    });
    return () => unsub();
  }, []);

  const checkProfileUpdate = async () => {
    if (updateChecking) return;
    setUpdateChecking(true);
    setUpdateMsg('जाँच हो रही है...');
    let foundBuild = 0;
    let foundUrl = DEFAULT_APK_URL;

    try {
      const res = await fetch(`${LATEST_RELEASE_API}?t=${Date.now()}`, {
        headers: { Accept: 'application/vnd.github+json' },
        cache: 'no-store',
      });
      if (res.ok) {
        const parsed = parseRelease((await res.json()) as GithubReleaseData);
        foundBuild = parsed.build;
        foundUrl = parsed.url;
      }
    } catch {
      foundBuild = 0;
    }

    if (foundBuild === 0) {
      try {
        const res = await fetch(`${RELEASES_LIST_API}&t=${Date.now()}`, {
          headers: { Accept: 'application/vnd.github+json' },
          cache: 'no-store',
        });
        if (res.ok) {
          const list = (await res.json()) as GithubReleaseData[];
          if (Array.isArray(list) && list.length > 0) {
            const parsed = parseRelease(list[0]);
            foundBuild = parsed.build;
            foundUrl = parsed.url;
          }
        }
      } catch {
        foundBuild = 0;
      }
    }

    if (foundBuild === 0) {
      for (const url of VERSION_JSON_URLS) {
        if (foundBuild > 0) break;
        try {
          const res = await fetch(`${url}?t=${Date.now()}`, { cache: 'no-store' });
          if (res.ok) {
            const data = (await res.json()) as { build?: number; apkUrl?: string };
            if (typeof data?.build === 'number' && Number.isFinite(data.build) && data.build > 0) {
              foundBuild = data.build;
              foundUrl = data.apkUrl || DEFAULT_APK_URL;
            }
          }
        } catch {
          continue;
        }
      }
    }

    setUpdateChecking(false);
    if (foundBuild > 0) {
      setApkUrl(foundUrl);
      if (foundBuild > CURRENT_BUILD) {
        setLatestBuild(foundBuild);
        setUpdateMsg(`नया अपडेट v${foundBuild} तैयार है!`);
      } else {
        setLatestBuild(null);
        setUpdateMsg(`आपका ऐप लेटेस्ट है (v${CURRENT_BUILD || foundBuild})`);
      }
    } else {
      setUpdateMsg('अभी GitHub से जवाब नहीं मिला');
    }
  };

  const userPosts = feed.posts.filter((post) => post.kind === 'user');
  const stats = [
    { label: 'AI गाने', value: songs.length },
    { label: 'मेरी पोस्ट', value: userPosts.length },
    { label: 'कुल पोस्ट', value: feed.posts.length },
  ];

  const openEditor = () => {
    setDraft(profile);
    setEditing(true);
  };

  const handleAvatarChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraft((prev) => ({ ...prev, avatar: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    const cleaned: GramUserProfile = {
      name: draft.name.trim() || 'आप',
      handle: draft.handle.trim().replace(/^@+/, '') || 'grb_user',
      bio: draft.bio.trim(),
      avatar: draft.avatar,
    };

    saveUserProfile(cleaned);
    setProfile(cleaned);

    if (fbUser) {
      try {
        await setDoc(doc(db, 'users', fbUser.uid), cleaned, { merge: true });
      } catch {
        setSaving(false);
        setEditing(false);
        return;
      }
    }

    setSaving(false);
    setEditing(false);
  };

  const handleEmailAuth = async () => {
    if (!email.trim() || !password.trim()) {
      setAuthError('ईमेल और पासवर्ड दोनों डालें।');
      return;
    }
    setAuthLoading(true);
    setAuthError('');
    try {
      if (isSignUp) {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
      setAuthOpen(false);
      setEmail('');
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'लॉगिन में समस्या आई।');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSendOtp = async () => {
    const formatted = phone.trim().startsWith('+') ? phone.trim() : `+91${phone.trim()}`;
    if (formatted.length < 12) {
      setAuthError('सही मोबाइल नंबर डालें (जैसे +919876543210)।');
      return;
    }
    setAuthLoading(true);
    setAuthError('');
    try {
      if (!window.recaptchaVerifier) {
        window.recaptchaVerifier = new RecaptchaVerifier(auth, 'grb-recaptcha', {
          size: 'invisible',
        });
      }
      const res = await signInWithPhoneNumber(auth, formatted, window.recaptchaVerifier);
      setConfirmation(res);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'OTP भेजने में समस्या आई।');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!confirmation || !otp.trim()) {
      setAuthError('OTP कोड डालें।');
      return;
    }
    setAuthLoading(true);
    setAuthError('');
    try {
      await confirmation.confirm(otp.trim());
      setAuthOpen(false);
      setPhone('');
      setOtp('');
      setConfirmation(null);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'गलत OTP कोड।');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGuestLogin = async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      await signInAnonymously(auth);
      setAuthOpen(false);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'गेस्ट लॉगिन में समस्या आई।');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  return (
    <div className="space-y-5 px-4 pb-8 pt-6">
      <div id="grb-recaptcha" />

      <section className="flex flex-col items-center gap-3 text-center">
        {profile.avatar ? (
          <img
            src={profile.avatar}
            alt={profile.name}
            className="h-24 w-24 rounded-full border-2 border-cyan-400/70 object-cover shadow-lg shadow-cyan-500/20"
          />
        ) : (
          <BrandLogo size={96} />
        )}

        <div>
          <h2 className="gold-cyan-text text-xl font-black tracking-wide">{profile.name}</h2>
          <p className="text-xs font-semibold text-cyan-300">@{profile.handle}</p>
          {profile.bio && <p className="mt-1 text-xs text-zinc-400">{profile.bio}</p>}
          <p className="mt-1 text-[10px] font-semibold text-zinc-500">
            {fbUser
              ? fbUser.isAnonymous
                ? 'गेस्ट अकाउंट (ऑनलाइन)'
                : `लॉगिन: ${fbUser.email || fbUser.phoneNumber || 'ऑनलाइन'}`
              : 'अभी लॉगिन नहीं है (सिर्फ़ लोकल)'}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={openEditor}
            className="flex items-center gap-1.5 rounded-full border border-[#2f2f2f] bg-[#161616] px-4 py-1.5 text-xs font-bold text-zinc-200 transition hover:border-cyan-400/60 active:scale-95"
          >
            <Edit3 className="h-3.5 w-3.5 text-cyan-300" /> प्रोफ़ाइल एडिट करें
          </button>

          {fbUser ? (
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-1.5 rounded-full border border-red-500/40 bg-red-500/10 px-4 py-1.5 text-xs font-bold text-red-300 active:scale-95"
            >
              <LogOut className="h-3.5 w-3.5" /> लॉगआउट
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setAuthError('');
                setAuthOpen(true);
              }}
              className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-400 to-cyan-400 px-4 py-1.5 text-xs font-black text-black active:scale-95"
            >
              <LogIn className="h-3.5 w-3.5" /> लॉगिन / साइनअप
            </button>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-[#262626] bg-[#121212] p-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-white">
              ऐप वर्जन: {CURRENT_BUILD > 0 ? `v${CURRENT_BUILD}` : 'लोकल'}
            </p>
            <p className="mt-0.5 text-[10px] text-zinc-400">
              {updateMsg || 'नया APK चेक करने के लिए दाएँ बटन पर टैप करें।'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void checkProfileUpdate()}
              disabled={updateChecking}
              className="flex items-center gap-1 rounded-full border border-cyan-400/50 bg-cyan-400/10 px-3 py-1.5 text-[10px] font-bold text-cyan-300 active:scale-95 disabled:opacity-60"
            >
              <RefreshCw className={`h-3 w-3 ${updateChecking ? 'animate-spin' : ''}`} />
              जाँचें
            </button>
            {latestBuild && (
              <a
                href={apkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 px-3 py-1.5 text-[10px] font-black text-black active:scale-95"
              >
                <Download className="h-3 w-3" />
                अपडेट
              </a>
            )}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-3 gap-2">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-[#262626] bg-[#141414] px-2 py-3.5 text-center">
            <p className="text-lg font-black text-white">{stat.value}</p>
            <p className="mt-0.5 text-[10px] text-zinc-400">{stat.label}</p>
          </div>
        ))}
      </section>

      <section className="space-y-2.5">
        <div className="flex items-center justify-between border-b border-[#1f1f1f] pb-2">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-300">मेरी पोस्ट ग्रिड</p>
          <span className="text-[10px] text-zinc-500">{userPosts.length} पोस्ट</span>
        </div>

        {userPosts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#2b2b2b] bg-[#111111] px-4 py-8 text-center">
            <User className="mx-auto mb-2 h-7 w-7 text-zinc-600" />
            <p className="text-xs text-zinc-400">अभी आपने कोई पोस्ट अपलोड नहीं की है।</p>
            <p className="mt-1 text-[10px] text-zinc-500">GRB Gram में जाकर "+ नई पोस्ट" से शुरुआत करें।</p>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1">
            {userPosts.map((post) => (
              <div
                key={post.id}
                className="relative aspect-square overflow-hidden rounded-lg border border-[#222222] bg-[#141414]"
              >
                {post.mediaKind === 'image' ? (
                  <img src={post.mediaUrl} alt={post.caption} className="h-full w-full object-cover" />
                ) : post.poster ? (
                  <img src={post.poster} alt={post.caption} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-[#181818] text-zinc-500">
                    {post.mediaKind === 'audio' ? <Music className="h-6 w-6" /> : <Film className="h-6 w-6" />}
                  </div>
                )}

                <span className="absolute right-1 top-1 rounded bg-black/65 p-0.5 text-white">
                  {post.mediaKind === 'video' ? (
                    <Film className="h-3 w-3" />
                  ) : post.mediaKind === 'audio' ? (
                    <Music className="h-3 w-3" />
                  ) : (
                    <ImageIcon className="h-3 w-3" />
                  )}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3">
          <div className="max-h-[90vh] w-full max-w-sm overflow-y-auto rounded-2xl border border-[#2a2a2a] bg-[#121212] p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-black text-white">प्रोफ़ाइल एडिट करें</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveProfile}
                  disabled={saving}
                  className="rounded-full bg-gradient-to-r from-amber-400 to-cyan-400 px-3 py-1 text-[11px] font-black text-black active:scale-95 disabled:opacity-60"
                >
                  {saving ? '...' : 'OK / सेव'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="rounded-full bg-[#222222] p-1 text-zinc-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mb-3 flex flex-col items-center gap-2">
              {draft.avatar ? (
                <img src={draft.avatar} alt="" className="h-20 w-20 rounded-full border-2 border-cyan-400 object-cover" />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-full border border-[#333] bg-[#1b1b1b] text-zinc-400">
                  <User className="h-8 w-8" />
                </div>
              )}
              <label className="cursor-pointer rounded-full bg-cyan-400/15 px-3 py-1 text-[11px] font-bold text-cyan-300">
                गैलरी से फ़ोटो चुनें
                <input type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
              </label>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="mb-1 block text-[10px] font-bold text-zinc-400">नाम</label>
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="आपका नाम"
                  className="w-full rounded-xl border border-[#2e2e2e] bg-[#1a1a1a] px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-bold text-zinc-400">यूज़रनेम (@handle)</label>
                <input
                  type="text"
                  value={draft.handle}
                  onChange={(e) => setDraft((prev) => ({ ...prev, handle: e.target.value }))}
                  placeholder="grb_user"
                  className="w-full rounded-xl border border-[#2e2e2e] bg-[#1a1a1a] px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-bold text-zinc-400">बायो</label>
                <textarea
                  rows={2}
                  value={draft.bio}
                  onChange={(e) => setDraft((prev) => ({ ...prev, bio: e.target.value }))}
                  placeholder="अपने बारे में लिखें..."
                  className="w-full rounded-xl border border-[#2e2e2e] bg-[#1a1a1a] px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveProfile}
              disabled={saving}
              className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-cyan-400 py-2.5 text-xs font-black text-black active:scale-95 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" /> {saving ? 'सेव हो रहा है...' : 'सेव करें / OK'}
            </button>
          </div>
        </div>
      )}

      {authOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3">
          <div className="max-h-[90vh] w-full max-w-sm space-y-3 overflow-y-auto rounded-2xl border border-[#2a2a2a] bg-[#121212] p-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-white">GRB अकाउंट लॉगिन</h3>
              <button
                type="button"
                onClick={() => setAuthOpen(false)}
                className="rounded-full bg-[#222222] p-1 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#1b1b1b] p-1">
              <button
                type="button"
                onClick={() => {
                  setAuthTab('email');
                  setAuthError('');
                }}
                className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-bold ${
                  authTab === 'email' ? 'bg-cyan-400 text-black' : 'text-zinc-300'
                }`}
              >
                <Mail className="h-3.5 w-3.5" /> Email
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab('phone');
                  setAuthError('');
                }}
                className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-bold ${
                  authTab === 'phone' ? 'bg-cyan-400 text-black' : 'text-zinc-300'
                }`}
              >
                <Phone className="h-3.5 w-3.5" /> Phone
              </button>
            </div>

            {authTab === 'email' ? (
              <div className="space-y-2.5">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ईमेल पता"
                  className="w-full rounded-xl border border-[#2e2e2e] bg-[#1a1a1a] px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="पासवर्ड (कम से कम 6 अक्षर)"
                  className="w-full rounded-xl border border-[#2e2e2e] bg-[#1a1a1a] px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                />
                <button
                  type="button"
                  onClick={handleEmailAuth}
                  disabled={authLoading}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-cyan-400 py-2.5 text-xs font-black text-black disabled:opacity-60"
                >
                  {isSignUp ? <UserPlus className="h-3.5 w-3.5" /> : <LogIn className="h-3.5 w-3.5" />}
                  {authLoading ? 'कृपया रुकें...' : isSignUp ? 'नया अकाउंट बनाएँ' : 'लॉगिन करें'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsSignUp((v) => !v)}
                  className="w-full text-center text-[11px] font-semibold text-cyan-300"
                >
                  {isSignUp ? 'पहले से अकाउंट है? लॉगिन करें' : 'नए यूज़र हैं? नया अकाउंट बनाएँ'}
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="मोबाइल नंबर (+919876543210)"
                  className="w-full rounded-xl border border-[#2e2e2e] bg-[#1a1a1a] px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                />
                {confirmation && (
                  <input
                    type="text"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="OTP कोड डालें"
                    className="w-full rounded-xl border border-[#2e2e2e] bg-[#1a1a1a] px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                  />
                )}
                <button
                  type="button"
                  onClick={confirmation ? handleVerifyOtp : handleSendOtp}
                  disabled={authLoading}
                  className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-cyan-400 py-2.5 text-xs font-black text-black disabled:opacity-60"
                >
                  {authLoading ? 'कृपया रुकें...' : confirmation ? 'OTP वेरिफ़ाई करें' : 'OTP भेजें'}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleGuestLogin}
              disabled={authLoading}
              className="w-full rounded-xl border border-[#333] bg-[#1b1b1b] py-2 text-xs font-bold text-zinc-200 disabled:opacity-60"
            >
              बिना लॉगिन (Guest) से शुरू करें
            </button>

            {authError && <p className="text-center text-[11px] text-red-400">{authError}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
