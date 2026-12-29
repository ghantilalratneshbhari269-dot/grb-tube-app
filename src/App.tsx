import { useEffect, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import AppHeader from '@/components/AppHeader';
import SearchBar from '@/components/SearchBar';
import SortFilterBar from '@/components/SortFilterBar';
import BottomNav from '@/components/BottomNav';
import UpdateBanner from '@/components/UpdateBanner';
import TubeSection from '@/components/TubeSection';
import ShortsSection from '@/components/ShortsSection';
import GramSection from '@/components/GramSection';
import StudioSection from '@/components/StudioSection';
import ProfileSection from '@/components/ProfileSection';
import { PlayerProvider } from '@/context/PlayerContext';
import { DEFAULT_FEED_QUERY } from '@/data/feed';
import { SECTIONS, type SectionId } from '@/data/sections';
import type { SearchSort } from '@/lib/youtube';
import GrbAiScreen from '@/ai/GrbAiScreen';
import WorldGame from '@/Games/WorldGame';

function AppShell() {
  const [section, setSection] = useState<SectionId>('tube');
  const [searchOpen, setSearchOpen] = useState(false);
  const [feedQuery, setFeedQuery] = useState(DEFAULT_FEED_QUERY);
  const [sort, setSort] = useState<SearchSort>('relevance');
  const [aiOpen, setAiOpen] = useState(false);
  const [gameOpen, setGameOpen] = useState(false);

  const aiOpenRef = useRef(aiOpen);
  const gameOpenRef = useRef(gameOpen);
  const searchOpenRef = useRef(searchOpen);
  const sectionRef = useRef(section);

  useEffect(() => {
    aiOpenRef.current = aiOpen;
  }, [aiOpen]);

  useEffect(() => {
    gameOpenRef.current = gameOpen;
  }, [gameOpen]);

  useEffect(() => {
    searchOpenRef.current = searchOpen;
  }, [searchOpen]);

  useEffect(() => {
    sectionRef.current = section;
  }, [section]);

  // पक्का Android बैक बटन कंट्रोल (पूरे ऐप के लिए)
  useEffect(() => {
    let listenerHandle: { remove: () => Promise<void> } | null = null;

    const handleBack = () => {
      // 1. अगर 7-in-1 गेम खुला है तो उसे बंद करें
      if (gameOpenRef.current) {
        setGameOpen(false);
        return true;
      }

      // 2. अगर GRB AI खुला है तो उसे बंद करें
      if (aiOpenRef.current) {
        setAiOpen(false);
        return true;
      }

      // 3. अगर बड़ा वीडियो प्लेयर खुला है तो उसे मिनी-प्लेयर बनाएँ
      if ((window as unknown as { __GRB_WATCH_OPEN__?: boolean }).__GRB_WATCH_OPEN__) {
        window.dispatchEvent(new Event('grb-minimize-player'));
        return true;
      }

      // 4. अगर सर्च बार खुला है तो उसे बंद करें
      if (searchOpenRef.current) {
        setSearchOpen(false);
        return true;
      }

      // 5. अगर Shorts / Gram / Studio / Profile पर हैं तो होम (Tube) पर लौटें
      if (sectionRef.current !== 'tube') {
        setSection('tube');
        return true;
      }

      return false;
    };

    try {
      void CapApp.addListener('backButton', () => {
        const handled = handleBack();
        if (!handled) {
          void CapApp.exitApp();
        }
      }).then((h) => {
        listenerHandle = h;
      });
    } catch {
      // web fallback
    }

    const onDocBack = (e: Event) => {
      if (handleBack()) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    document.addEventListener('backbutton', onDocBack, true);

    return () => {
      document.removeEventListener('backbutton', onDocBack, true);
      try {
        void listenerHandle?.remove();
      } catch {}
    };
  }, []);

  const handleSearch = (query: string) => {
    setFeedQuery(query);
    setSection('tube');
  };

  const handleAiPlaySong = (query: string) => {
    setAiOpen(false);
    handleSearch(query);
  };

  const isShorts = section === 'shorts';
  const isTube = section === 'tube';

  return (
    <div className="relative mx-auto flex h-dvh max-w-md select-none flex-col overflow-hidden border-x border-[#1a1a1a] bg-[#080808]">
      <UpdateBanner />
      {isTube && (
        <>
          <AppHeader
            title={SECTIONS[section].title}
            searchOpen={searchOpen}
            onToggleSearch={() => setSearchOpen((open) => !open)}
          />
          {searchOpen && <SearchBar onSubmit={handleSearch} />}
          {searchOpen && <SortFilterBar value={sort} onChange={setSort} />}
        </>
      )}

      <main className={isShorts ? 'flex-1 overflow-hidden pb-16' : 'no-scrollbar flex-1 overflow-y-auto pb-24'}>
        {section === 'tube' && (
          <TubeSection
            query={feedQuery}
            sort={sort}
            onSelectQuery={setFeedQuery}
          />
        )}
        {section === 'shorts' && <ShortsSection />}
        {section === 'gram' && <GramSection />}
        {section === 'studio' && <StudioSection />}
        {section === 'profile' && <ProfileSection />}
      </main>

      {/* Floating 7-IN-1 Game Button */}
      {!aiOpen && !gameOpen && (
        <button
          onClick={() => setGameOpen(true)}
          className="fixed bottom-44 right-4 z-40 flex items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-500 via-cyan-500 to-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-cyan-950/60 active:scale-95"
          aria-label="Open 7-in-1 Game"
        >
          <span>🎮</span>
          <span>Game</span>
        </button>
      )}

      {/* Floating GRB AI Button */}
      {!aiOpen && !gameOpen && (
        <button
          onClick={() => setAiOpen(true)}
          className="fixed bottom-32 right-4 z-40 flex items-center gap-1.5 rounded-full bg-gradient-to-r from-red-600 via-amber-500 to-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-blue-950/60 active:scale-95"
          aria-label="Open GRB AI"
        >
          <span>🤖</span>
          <span>GRB AI</span>
        </button>
      )}

      {/* GRB 7-IN-1 WORLD Game Overlay */}
      {gameOpen && <WorldGame onClose={() => setGameOpen(false)} />}

      {/* GRB AI Full Overlay Screen */}
      {aiOpen && (
        <div className="fixed inset-0 z-50 mx-auto flex max-w-md flex-col bg-slate-950">
          <div className="flex items-center justify-end border-b border-slate-800 bg-slate-900 px-3 py-1.5">
            <button
              onClick={() => setAiOpen(false)}
              className="rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold text-white hover:bg-red-600"
            >
              ✕ बंद करें
            </button>
          </div>
          <div className="flex-1 overflow-hidden">
            <GrbAiScreen onPlaySongQuery={handleAiPlaySong} />
          </div>
        </div>
      )}

      <BottomNav active={section} onChange={setSection} />
    </div>
  );
}

function App() {
  return (
    <PlayerProvider>
      <AppShell />
    </PlayerProvider>
  );
}

export default App;
