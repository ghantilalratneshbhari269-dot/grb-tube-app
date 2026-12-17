import { useState } from 'react';
import AppHeader from '@/components/AppHeader';
import SearchBar from '@/components/SearchBar';
import SectionTabs from '@/components/SectionTabs';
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

function AppShell() {
  const [section, setSection] = useState<SectionId>('tube');
  const [searchOpen, setSearchOpen] = useState(false);
  const [feedQuery, setFeedQuery] = useState(DEFAULT_FEED_QUERY);
  const [sort, setSort] = useState<SearchSort>('relevance');
  const [aiOpen, setAiOpen] = useState(false);

  const handleSearch = (query: string) => {
    setFeedQuery(query);
    setSection('tube');
  };

  const handleAiPlaySong = (query: string) => {
    setAiOpen(false);
    handleSearch(query);
  };

  const isShorts = section === 'shorts';

  return (
    <div className="relative mx-auto flex h-dvh max-w-md select-none flex-col overflow-hidden border-x border-[#1a1a1a] bg-[#080808]">
      <UpdateBanner />
      {!isShorts && (
        <>
          <AppHeader
            title={SECTIONS[section].title}
            searchOpen={searchOpen}
            onToggleSearch={() => setSearchOpen((open) => !open)}
          />
          {searchOpen && <SearchBar onSubmit={handleSearch} />}
          {searchOpen && <SortFilterBar value={sort} onChange={setSort} />}
          <SectionTabs active={section} onChange={setSection} />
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

      {/* Floating GRB AI Button (v87 बैज से ऊपर) */}
      {!aiOpen && (
        <button
          onClick={() => setAiOpen(true)}
          className="fixed bottom-32 right-4 z-40 flex items-center gap-1.5 rounded-full bg-gradient-to-r from-red-600 via-amber-500 to-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-blue-950/60 active:scale-95"
          aria-label="Open GRB AI"
        >
          <span>🤖</span>
          <span>GRB AI</span>
        </button>
      )}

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
