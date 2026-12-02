import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  CheckSquare,
  Clock,
  Compass,
  Sun,
  Moon,
  Bookmark,
  History,
  X,
} from 'lucide-react';
import { ActiveTab } from '../types';
import { getLocalDateStr, useStore } from '../context/StoreContext';

interface Props {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: ActiveTab) => void;
  onOpenParkingLot: () => void;
  onOpenTimeline: () => void;
}

export default function CommandPalette({
  open,
  onClose,
  onNavigate,
  onOpenParkingLot,
  onOpenTimeline,
}: Props) {
  const { tasks, goals, parkingLot, addTask, toggleTheme, theme } = useStore();
  const [query, setQuery] = useState('');

  const trimmed = query.trim().toLowerCase();

  const searchResults = useMemo(() => {
    if (!trimmed) return { tasks: [], goals: [], parked: [] };
    return {
      tasks: tasks
        .filter((t) => t.title.toLowerCase().includes(trimmed) || t.notes.toLowerCase().includes(trimmed))
        .slice(0, 5),
      goals: goals
        .filter((g) => g.title.toLowerCase().includes(trimmed) || g.why.toLowerCase().includes(trimmed))
        .slice(0, 4),
      parked: parkingLot.filter((p) => p.content.toLowerCase().includes(trimmed)).slice(0, 4),
    };
  }, [tasks, goals, parkingLot, trimmed]);

  if (!open) return null;

  const handleQuickCapture = async () => {
    const raw = query.trim();
    if (!raw) return;
    await addTask({
      title: raw,
      scheduled_date: getLocalDateStr(),
      category: 'Personal',
      effort: 'Normal',
    });
    setQuery('');
    onClose();
    onNavigate('today');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] p-4 bg-slate-900/35 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg calm-card overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-sand dark:border-slatebg-border">
          <Search size={16} className="text-slate-400 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tasks, goals, notes — or type to quick-add a task..."
            className="flex-1 bg-transparent text-sm focus:outline-none"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && query.trim()) handleQuickCapture();
            }}
          />
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X size={16} />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {query.trim() && (
            <button
              type="button"
              onClick={handleQuickCapture}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-sm bg-sage-soft/70 dark:bg-sage/15 text-sage-dark dark:text-sage hover:bg-sage hover:text-white transition-colors"
            >
              <Plus size={15} />
              <span>
                Add <strong>&ldquo;{query.trim()}&rdquo;</strong> to Today
              </span>
            </button>
          )}

          {/* Navigation shortcuts */}
          {!trimmed && (
            <div className="space-y-0.5">
              <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Navigate
              </p>
              <button
                type="button"
                onClick={() => {
                  onNavigate('today');
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm hover:bg-linen dark:hover:bg-slatebg"
              >
                <CheckSquare size={15} className="text-sage" /> Go to Today
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('focus');
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm hover:bg-linen dark:hover:bg-slatebg"
              >
                <Clock size={15} className="text-sky-pastel" /> Go to Focus Timer
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('horizon');
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm hover:bg-linen dark:hover:bg-slatebg"
              >
                <Compass size={15} className="text-apricot" /> Go to Horizon
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenParkingLot();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm hover:bg-linen dark:hover:bg-slatebg"
              >
                <Bookmark size={15} className="text-sage" /> Open Parking Lot
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenTimeline();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm hover:bg-linen dark:hover:bg-slatebg"
              >
                <History size={15} className="text-sage" /> Open Personal Timeline
              </button>
              <button
                type="button"
                onClick={() => {
                  toggleTheme();
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm hover:bg-linen dark:hover:bg-slatebg"
              >
                {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
                Switch to {theme === 'light' ? 'Evening Slate (Dark)' : 'Morning Matcha (Light)'}
              </button>
            </div>
          )}

          {/* Search Matches */}
          {searchResults.tasks.length > 0 && (
            <div className="pt-1">
              <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Tasks
              </p>
              {searchResults.tasks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    onNavigate('today');
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm hover:bg-linen dark:hover:bg-slatebg text-left"
                >
                  <span className={t.status === 'completed' ? 'line-through text-slate-400' : ''}>
                    {t.title}
                  </span>
                  <span className="text-[11px] text-slate-400">{t.category}</span>
                </button>
              ))}
            </div>
          )}

          {searchResults.goals.length > 0 && (
            <div className="pt-1">
              <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Horizon Goals
              </p>
              {searchResults.goals.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    onNavigate('horizon');
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm hover:bg-linen dark:hover:bg-slatebg text-left"
                >
                  <span>{g.title}</span>
                  <span className="text-[11px] text-slate-400 capitalize">{g.lane}</span>
                </button>
              ))}
            </div>
          )}

          {searchResults.parked.length > 0 && (
            <div className="pt-1">
              <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Parking Lot
              </p>
              {searchResults.parked.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenParkingLot();
                  }}
                  className="w-full px-3 py-2 rounded-xl text-sm hover:bg-linen dark:hover:bg-slatebg text-left truncate"
                >
                  {p.content}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
