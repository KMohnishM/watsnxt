import React, { useMemo, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  ArrowRight,
  Trash2,
  BookmarkPlus,
  Clock,
} from 'lucide-react';
import { getLocalDateStr, useStore } from '../context/StoreContext';

const PRESETS = [15, 25, 45, 60];

function formatClock(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatDurationHuman(seconds: number): string {
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export default function FocusPage() {
  const {
    timer,
    displaySeconds,
    setTimerMode,
    setCountdownMinutes,
    startTimer,
    pauseTimer,
    resetTimer,
    finishStopwatchSession,
    focusSessions,
    deleteFocusSession,
    scratchpad,
    setScratchpadText,
    addTask,
    addParkingItem,
  } = useStore();

  const [customMins, setCustomMins] = useState('30');
  const [convertedToast, setConvertedToast] = useState<string | null>(null);
  const todayStr = getLocalDateStr();

  const todayTotalSec = useMemo(() => {
    return focusSessions
      .filter((s) => (s.ended_at || s.created_at).startsWith(todayStr))
      .reduce((acc, s) => acc + s.duration_seconds, 0);
  }, [focusSessions, todayStr]);

  // Weekly 7-day overview
  const weeklyData = useMemo(() => {
    const days: { date: string; label: string; minutes: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = getLocalDateStr(d);
      const label = d.toLocaleDateString(undefined, { weekday: 'short' });
      const totalSec = focusSessions
        .filter((s) => (s.ended_at || s.created_at).startsWith(dateStr))
        .reduce((acc, s) => acc + s.duration_seconds, 0);
      days.push({ date: dateStr, label, minutes: Math.round(totalSec / 60) });
    }
    const maxMins = Math.max(30, ...days.map((x) => x.minutes));
    return { days, maxMins };
  }, [focusSessions]);

  // SVG ring progress
  const radius = 108;
  const circumference = 2 * Math.PI * radius;
  const progressFraction =
    timer.mode === 'countdown' && timer.durationSec > 0
      ? Math.min(1, Math.max(0, 1 - displaySeconds / timer.durationSec))
      : (displaySeconds % 3600) / 3600;
  const dashOffset = circumference * (1 - progressFraction);

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(customMins);
    if (!isNaN(val) && val > 0 && val <= 240) {
      setCountdownMinutes(val);
    }
  };

  const handleScratchpadToTask = async () => {
    const lines = scratchpad
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) return;
    const firstLine = lines[0];
    await addTask({
      title: firstLine,
      notes: lines.slice(1).join('\n'),
      scheduled_date: todayStr,
      category: 'Personal',
      effort: 'Normal',
    });
    setScratchpadText(lines.slice(1).join('\n'));
    setConvertedToast(`Added "${firstLine}" to Today`);
    window.setTimeout(() => setConvertedToast(null), 2500);
  };

  const handleScratchpadToParking = async () => {
    const trimmed = scratchpad.trim();
    if (!trimmed) return;
    await addParkingItem(trimmed, 'focus');
    setScratchpadText('');
    setConvertedToast('Moved note to Parking Lot');
    window.setTimeout(() => setConvertedToast(null), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-sage-dark dark:text-sage">
            Independent Time Space
          </p>
          <h1 className="text-2xl font-semibold tracking-tight mt-0.5">What deserves attention now?</h1>
        </div>
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sage-soft dark:bg-sage/15 text-sage-dark dark:text-sage text-xs font-medium">
          <Clock size={14} />
          Focused today: {formatDurationHuman(todayTotalSec)}
        </div>
      </div>

      {/* Main Timer Card */}
      <div className="calm-card p-6 sm:p-8 flex flex-col items-center">
        {/* Mode Switch */}
        <div className="inline-flex p-1 rounded-xl bg-linen dark:bg-slatebg border border-sand dark:border-slatebg-border mb-6">
          <button
            type="button"
            onClick={() => setTimerMode('countdown')}
            className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-all ${
              timer.mode === 'countdown'
                ? 'bg-white dark:bg-slatebg-card shadow-sm text-slate-900 dark:text-white'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Countdown
          </button>
          <button
            type="button"
            onClick={() => setTimerMode('stopwatch')}
            className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-all ${
              timer.mode === 'stopwatch'
                ? 'bg-white dark:bg-slatebg-card shadow-sm text-slate-900 dark:text-white'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Stopwatch
          </button>
        </div>

        {/* Circular Dial */}
        <div className="relative w-60 h-60 flex items-center justify-center">
          <svg className="w-60 h-60 -rotate-90" viewBox="0 0 240 240">
            <circle
              cx="120"
              cy="120"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="8"
              className="text-sand/70 dark:text-slatebg-border"
            />
            <circle
              cx="120"
              cy="120"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className={`transition-all duration-300 ${
                timer.mode === 'countdown' ? 'text-sage' : 'text-sky-pastel'
              }`}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-5xl font-light tracking-tight tabular-nums">
              {formatClock(displaySeconds)}
            </span>
            <span className="text-xs text-slate-400 mt-1.5 uppercase tracking-wider">
              {timer.status === 'completed'
                ? 'Session complete'
                : timer.status === 'running'
                ? 'In focus'
                : timer.status === 'paused'
                ? 'Paused'
                : 'Ready'}
            </span>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-3 mt-6">
          {timer.status === 'running' ? (
            <button
              type="button"
              onClick={pauseTimer}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-apricot text-slate-900 font-medium text-sm hover:opacity-90 transition-opacity"
            >
              <Pause size={16} /> Pause
            </button>
          ) : (
            <button
              type="button"
              onClick={startTimer}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-sage hover:bg-sage-dark text-white font-medium text-sm transition-colors"
            >
              <Play size={16} /> {timer.status === 'paused' ? 'Resume' : 'Start'}
            </button>
          )}

          {timer.mode === 'stopwatch' && (timer.status === 'running' || timer.status === 'paused') && (
            <button
              type="button"
              onClick={() => finishStopwatchSession()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-mint text-teal-950 font-medium text-sm hover:opacity-90 transition-opacity"
            >
              <CheckCircle2 size={16} /> Save Session
            </button>
          )}

          <button
            type="button"
            onClick={resetTimer}
            title="Reset"
            className="p-2.5 rounded-xl border border-sand dark:border-slatebg-border text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-linen dark:hover:bg-slatebg transition-colors"
          >
            <RotateCcw size={16} />
          </button>
        </div>

        {/* Presets & Custom Duration */}
        {timer.mode === 'countdown' && (
          <div className="flex flex-wrap items-center justify-center gap-2 mt-6 pt-5 border-t border-sand/60 dark:border-slatebg-border w-full">
            {PRESETS.map((mins) => {
              const active = timer.durationSec === mins * 60;
              return (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setCountdownMinutes(mins)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                    active
                      ? 'bg-sage-soft dark:bg-sage/20 text-sage-dark dark:text-sage ring-1 ring-sage/40'
                      : 'bg-linen dark:bg-slatebg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {mins}m
                </button>
              );
            })}
            <form onSubmit={handleCustomSubmit} className="inline-flex items-center gap-1.5 ml-1">
              <input
                type="number"
                min={1}
                max={240}
                value={customMins}
                onChange={(e) => setCustomMins(e.target.value)}
                className="w-16 px-2.5 py-1 text-xs rounded-lg bg-linen dark:bg-slatebg border border-sand dark:border-slatebg-border text-center focus:outline-none focus:ring-1 focus:ring-sage"
              />
              <button
                type="submit"
                className="px-2.5 py-1 text-xs rounded-lg border border-sand dark:border-slatebg-border text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                Set min
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Scratchpad & Weekly Overview Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Scratchpad */}
        <div className="calm-card p-5 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-sm font-semibold">Scratchpad</h2>
              <p className="text-xs text-slate-400">Autosaved brain dump during focus</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleScratchpadToTask}
                disabled={!scratchpad.trim()}
                title="Convert first line into a Today task"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-sage-soft dark:bg-sage/15 text-sage-dark dark:text-sage disabled:opacity-40 hover:bg-sage hover:text-white transition-colors"
              >
                To Task <ArrowRight size={12} />
              </button>
              <button
                type="button"
                onClick={handleScratchpadToParking}
                disabled={!scratchpad.trim()}
                title="Send note to Parking Lot"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-linen dark:bg-slatebg text-slate-600 dark:text-slate-300 disabled:opacity-40 hover:bg-sand/60"
              >
                <BookmarkPlus size={12} /> Park
              </button>
            </div>
          </div>

          <textarea
            value={scratchpad}
            onChange={(e) => setScratchpadText(e.target.value)}
            placeholder="Jot down stray thoughts here so they don't pull you out of focus..."
            rows={6}
            className="calm-input w-full flex-1 resize-none mt-1"
          />

          {convertedToast && (
            <p className="text-xs text-sage-dark dark:text-sage mt-2 font-medium">
              {convertedToast}
            </p>
          )}
        </div>

        {/* Weekly Overview & Recent Sessions */}
        <div className="calm-card p-5 space-y-5">
          <div>
            <h2 className="text-sm font-semibold">Weekly Overview</h2>
            <p className="text-xs text-slate-400">Calm focus minutes across the last 7 days</p>
          </div>

          <div className="flex items-end justify-between gap-2 h-28 pt-2">
            {weeklyData.days.map((d) => {
              const pct = Math.max(6, Math.round((d.minutes / weeklyData.maxMins) * 100));
              const isToday = d.date === todayStr;
              return (
                <div key={d.date} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-[10px] text-slate-400 tabular-nums">
                    {d.minutes > 0 ? `${d.minutes}m` : ''}
                  </span>
                  <div className="w-full max-w-[28px] flex-1 flex items-end">
                    <div
                      className={`w-full rounded-t-lg transition-all duration-300 ${
                        isToday ? 'bg-sage' : 'bg-sky-pastel/70 dark:bg-sky-pastel/40'
                      }`}
                      style={{ height: d.minutes > 0 ? `${pct}%` : '4px' }}
                    />
                  </div>
                  <span
                    className={`text-[11px] ${
                      isToday ? 'font-semibold text-sage-dark dark:text-sage' : 'text-slate-400'
                    }`}
                  >
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="border-t border-sand/60 dark:border-slatebg-border pt-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Recent Sessions ({focusSessions.length})
            </h3>
            {focusSessions.length === 0 ? (
              <p className="text-xs text-slate-400">No recorded sessions yet.</p>
            ) : (
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {focusSessions.slice(0, 12).map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded-lg bg-linen/60 dark:bg-slatebg"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          s.mode === 'countdown' ? 'bg-sage' : 'bg-sky-pastel'
                        }`}
                      />
                      <span className="font-medium">{formatDurationHuman(s.duration_seconds)}</span>
                      <span className="text-slate-400 capitalize">({s.mode})</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-400">
                      <span>
                        {new Date(s.ended_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteFocusSession(s.id)}
                        className="hover:text-rose-500"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
