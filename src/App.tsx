import React, { useEffect, useState } from 'react';
import {
  CheckSquare,
  Clock,
  Compass,
  Search,
  Bookmark,
  CalendarDays,
  Sun,
  Moon,
  Settings,
} from 'lucide-react';
import { StoreProvider, useStore } from './context/StoreContext';
import { ActiveTab } from './types';
import TodayPage from './pages/TodayPage';
import FocusPage from './pages/FocusPage';
import HorizonPage from './pages/HorizonPage';
import ParkingLotDrawer from './components/ParkingLotDrawer';
import TimelineDrawer from './components/TimelineDrawer';
import ReflectionModal from './components/ReflectionModal';
import CommandPalette from './components/CommandPalette';
import SettingsModal from './components/SettingsModal';
import PasscodeGate from './components/PasscodeGate';

function WatsNxtShell() {
  const {
    authChecking,
    isAuthenticated,
    theme,
    toggleTheme,
    parkingLot,
    realtimeStatus,
    timer,
    displaySeconds,
  } = useStore();
  const [activeTab, setActiveTab] = useState<ActiveTab>('today');
  const [parkingOpen, setParkingOpen] = useState(false);
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [reflectionOpen, setReflectionOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Global Ctrl/Cmd + K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navItems: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
    { id: 'today', label: 'Today', icon: <CheckSquare size={16} /> },
    { id: 'focus', label: 'Focus', icon: <Clock size={16} /> },
    { id: 'horizon', label: 'Horizon', icon: <Compass size={16} /> },
  ];

  const miniTimer =
    timer.status === 'running'
      ? `${String(Math.floor(displaySeconds / 60)).padStart(2, '0')}:${String(
          displaySeconds % 60
        ).padStart(2, '0')}`
      : null;

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-linen dark:bg-slatebg">
        <div className="w-6 h-6 rounded-full border-2 border-sage border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <PasscodeGate />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-linen dark:bg-slatebg text-slate-800 dark:text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-linen/85 dark:bg-slatebg/85 border-b border-sand/80 dark:border-slatebg-border">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-sage/20 border border-sage/40 flex items-center justify-center">
              <span className="w-2.5 h-2.5 rounded-full bg-sage" />
            </div>
            <span className="font-semibold tracking-tight text-lg">watsnxt</span>
            <span
              title={`Neon Realtime: ${realtimeStatus}`}
              className={`hidden sm:inline-block w-2 h-2 rounded-full ${
                realtimeStatus === 'live'
                  ? 'bg-sage'
                  : realtimeStatus === 'connecting'
                  ? 'bg-butter'
                  : 'bg-slate-300 dark:bg-slate-600'
              }`}
            />
          </div>

          {/* Center Tabs (Desktop) */}
          <nav className="hidden md:flex items-center gap-1 p-1 rounded-2xl bg-white/80 dark:bg-slatebg-card border border-sand dark:border-slatebg-border">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-xl text-sm font-medium transition-all ${
                    active
                      ? 'bg-sage text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {item.icon}
                  {item.label}
                  {item.id === 'focus' && miniTimer && (
                    <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-white/25 tabular-nums">
                      {miniTimer}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Utilities */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              title="Quick Switcher & Capture (Ctrl+K)"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/80 dark:bg-slatebg-card border border-sand dark:border-slatebg-border text-xs text-slate-500 hover:border-sage transition-colors"
            >
              <Search size={14} />
              <span className="hidden sm:inline">Quick</span>
              <kbd className="hidden sm:inline text-[10px] px-1 py-0.2 bg-linen dark:bg-slatebg rounded border border-sand dark:border-slatebg-border">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setParkingOpen(true)}
              title="Parking Lot"
              className="relative p-2 rounded-xl bg-white/80 dark:bg-slatebg-card border border-sand dark:border-slatebg-border text-slate-500 hover:text-sage-dark hover:border-sage transition-colors"
            >
              <Bookmark size={16} />
              {parkingLot.length > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-apricot text-slate-900 text-[10px] font-semibold flex items-center justify-center">
                  {parkingLot.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setTimelineOpen(true)}
              title="Calendar & Timeline"
              className="p-2 rounded-xl bg-white/80 dark:bg-slatebg-card border border-sand dark:border-slatebg-border text-slate-500 hover:text-sage-dark hover:border-sage transition-colors"
            >
              <CalendarDays size={16} />
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="Data & Sync Settings"
              className="p-2 rounded-xl bg-white/80 dark:bg-slatebg-card border border-sand dark:border-slatebg-border text-slate-500 hover:text-sage-dark hover:border-sage transition-colors"
            >
              <Settings size={16} />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              title="Switch Theme"
              className="p-2 rounded-xl bg-white/80 dark:bg-slatebg-card border border-sand dark:border-slatebg-border text-slate-500 hover:text-sage-dark hover:border-sage transition-colors"
            >
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-7 pb-24 md:pb-12">
        {activeTab === 'today' && <TodayPage onOpenReflection={() => setReflectionOpen(true)} />}
        {activeTab === 'focus' && <FocusPage />}
        {activeTab === 'horizon' && <HorizonPage />}
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slatebg-card/95 backdrop-blur-md border-t border-sand dark:border-slatebg-border flex justify-around py-2 px-2">
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-1 px-4 py-1 rounded-xl text-xs font-medium ${
                active ? 'text-sage-dark dark:text-sage' : 'text-slate-400'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Drawers & Modals */}
      <ParkingLotDrawer open={parkingOpen} onClose={() => setParkingOpen(false)} />
      <TimelineDrawer open={timelineOpen} onClose={() => setTimelineOpen(false)} />
      <ReflectionModal open={reflectionOpen} onClose={() => setReflectionOpen(false)} />
      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onNavigate={setActiveTab}
        onOpenParkingLot={() => setParkingOpen(true)}
        onOpenTimeline={() => setTimelineOpen(true)}
      />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <WatsNxtShell />
    </StoreProvider>
  );
}
