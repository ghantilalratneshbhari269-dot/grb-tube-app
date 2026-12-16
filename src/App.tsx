import { useEffect, useRef, useState } from 'react';
import AppHeader from '@/components/AppHeader';
import SearchBar from '@/components/SearchBar';
import SectionTabs from '@/components/SectionTabs';
import SortFilterBar from '@/components/SortFilterBar';
import BottomNav from '@/components/BottomNav';
import FullscreenPlayer from '@/components/FullscreenPlayer';
import MiniPlayer from '@/components/MiniPlayer';
import TubeSection from '@/components/TubeSection';
import GramSection from '@/components/GramSection';
import StudioSection from '@/components/StudioSection';
import ProfileSection from '@/components/ProfileSection';
import { PlayerProvider } from '@/context/PlayerContext';
import { usePlayer } from '@/context/playerContext';
import { DEFAULT_FEED_QUERY } from '@/data/feed';
import { SECTIONS, type SectionId } from '@/data/sections';
import type { SearchSort } from '@/lib/youtube';

function AppShell() {
  const [section, setSection] = useState<SectionId>('tube');
  const [searchOpen, setSearchOpen] = useState(false);
  const [feedQuery, setFeedQuery] = useState(DEFAULT_FEED_QUERY);
  const [sort, setSort] = useState<SearchSort>('relevance');
  const [expanded, setExpanded] = useState(false);
  const player = usePlayer();
  const lastOpenedTrackIdRef = useRef<string | null>(null);

  // Automatically open fullscreen video player whenever a new song is tapped from the list
  useEffect(() => {
    const currentId = player.track?.id ?? null;
    if (!currentId) {
      lastOpenedTrackIdRef.current = null;
      setExpanded(false);
      return;
    }
    if (currentId !== lastOpenedTrackIdRef.current) {
      lastOpenedTrackIdRef.current = currentId;
      setExpanded(true);
    }
  }, [player.track?.id]);

  // Let the phone's Back button minimize the player instead of leaving the app.
  useEffect(() => {
    if (!expanded) return;
    window.history.pushState({ grbPlayer: 'expanded' }, '');
    const onPopState = () => setExpanded(false);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [expanded]);

  const minimizePlayer = () => {
    if (window.history.state?.grbPlayer === 'expanded') window.history.back();
    else setExpanded(false);
  };

  const handleSearch = (query: string) => {
    setFeedQuery(query);
    setSection('tube');
  };

  return (
    <div className="relative mx-auto flex h-dvh max-w-md select-none flex-col overflow-hidden border-x border-[#1a1a1a] bg-[#080808]">
      <AppHeader
        title={SECTIONS[section].title}
        searchOpen={searchOpen}
        onToggleSearch={() => setSearchOpen((open) => !open)}
      />
      {searchOpen && <SearchBar onSubmit={handleSearch} />}
      {searchOpen && <SortFilterBar value={sort} onChange={setSort} />}
      <SectionTabs active={section} onChange={setSection} />

      <main className="no-scrollbar flex-1 overflow-y-auto pb-40">
        {section === 'tube' && (
          <TubeSection query={feedQuery} sort={sort} onSelectQuery={setFeedQuery} />
        )}
        {section === 'gram' && <GramSection />}
        {section === 'studio' && <StudioSection />}
        {section === 'profile' && <ProfileSection />}
      </main>

      <MiniPlayer
        track={player.track}
        status={player.status}
        isPlaying={player.isPlaying}
        canSkip={player.canSkip}
        onToggle={player.togglePlayPause}
        onPrevious={player.playPrevious}
        onNext={player.playNext}
        onClose={player.close}
        onExpand={() => setExpanded(true)}
      />
      {expanded && player.track && (
        <FullscreenPlayer
          track={player.track}
          upNext={player.upNext}
          queueLoading={player.queueLoading}
          status={player.status}
          isPlaying={player.isPlaying}
          canSkip={player.canSkip}
          onToggle={player.togglePlayPause}
          onPrevious={player.playPrevious}
          onNext={player.playNext}
          onPlayFromQueue={(item) => player.play(item)}
          onMinimize={minimizePlayer}
          attachVideoSurface={player.attachVideoSurface}
        />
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
