import React, { useMemo, useState } from 'react';
import {
  X,
  CheckCircle2,
  Clock,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  MoonStar,
  Calendar,
  Compass,
} from 'lucide-react';
import { getLocalDateStr, useStore } from '../context/StoreContext';

interface Props {
  open: boolean;
  onClose: () => void;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const LANE_LABELS: Record<string, string> = {
  month: 'This Month',
  quarter: 'This Quarter',
  someday: 'Someday',
};

export default function TimelineDrawer({ open, onClose }: Props) {
  const { tasks, goals, focusSessions, reflections } = useStore();
  const todayStr = getLocalDateStr();
  const [selectedDate, setSelectedDate] = useState(() => todayStr);
  const [viewMonth, setViewMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  // Aggregate daily activity, scheduled tasks, & horizon target dates across all dates
  const dayStats = useMemo(() => {
    const map = new Map<
      string,
      { completed: number; focusMinutes: number; scheduled: number; horizon: number }
    >();

    const ensure = (dateStr: string) => {
      let cur = map.get(dateStr);
      if (!cur) {
        cur = { completed: 0, focusMinutes: 0, scheduled: 0, horizon: 0 };
        map.set(dateStr, cur);
      }
      return cur;
    };

    tasks.forEach((t) => {
      if (t.status === 'completed' && t.completed_at) {
        const d = t.completed_at.slice(0, 10);
        ensure(d).completed += 1;
      } else if (t.status === 'pending' && t.scheduled_date) {
        ensure(t.scheduled_date).scheduled += 1;
      }
    });

    goals.forEach((g) => {
      if (!g.archived && g.target_date) {
        ensure(g.target_date).horizon += 1;
      }
    });

    focusSessions.forEach((s) => {
      const endIso = s.ended_at || s.created_at;
      const d = endIso.slice(0, 10);
      ensure(d).focusMinutes += Math.round(s.duration_seconds / 60);
    });

    return map;
  }, [tasks, goals, focusSessions]);

  // Build calendar cells for viewMonth
  const calendarCells = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{ day: number | null; dateStr: string | null }> = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ day: null, dateStr: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(
        2,
        '0'
      )}`;
      cells.push({ day: d, dateStr });
    }
    return cells;
  }, [viewMonth]);

  // Events, scheduled tasks, & horizon goals for selectedDate
  const {
    events,
    scheduledForDay,
    horizonForDay,
    reflectionForDay,
    dayCompletedCount,
    dayFocusMins,
  } = useMemo(() => {
      const items: {
        id: string;
        time: string;
        timestamp: number;
        type: 'task' | 'focus';
        title: string;
        subtitle: string;
      }[] = [];

      let completedCnt = 0;
      let focusSec = 0;

      tasks.forEach((t) => {
        if (t.status === 'completed' && t.completed_at?.startsWith(selectedDate)) {
          completedCnt++;
          const dt = new Date(t.completed_at);
          items.push({
            id: `task-${t.id}`,
            time: dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            timestamp: dt.getTime(),
            type: 'task',
            title: t.title,
            subtitle: `${t.category} · ${t.effort}`,
          });
        }
      });

      focusSessions.forEach((s) => {
        const endIso = s.ended_at || s.created_at;
        if (endIso.startsWith(selectedDate)) {
          focusSec += s.duration_seconds;
          const dt = new Date(endIso);
          const mins = Math.max(1, Math.round(s.duration_seconds / 60));
          items.push({
            id: `focus-${s.id}`,
            time: dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            timestamp: dt.getTime(),
            type: 'focus',
            title: `${mins}m Focus Session`,
            subtitle: s.mode === 'countdown' ? 'Countdown' : 'Stopwatch',
          });
        }
      });

      const scheduled = tasks.filter(
        (t) => t.status === 'pending' && t.scheduled_date === selectedDate
      );
      const horizon = goals.filter(
        (g) => !g.archived && g.target_date === selectedDate
      );
      const refl = reflections.find((r) => r.date === selectedDate) ?? null;

      return {
        events: items.sort((a, b) => b.timestamp - a.timestamp),
        scheduledForDay: scheduled,
        horizonForDay: horizon,
        reflectionForDay: refl,
        dayCompletedCount: completedCnt,
        dayFocusMins: Math.round(focusSec / 60),
      };
    }, [tasks, goals, focusSessions, reflections, selectedDate]);

  if (!open) return null;

  const shiftMonth = (delta: number) => {
    setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/30 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-linen dark:bg-slatebg border-l border-sand dark:border-slatebg-border h-full flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-sand dark:border-slatebg-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarDays size={18} className="text-sage-dark dark:text-sage" />
            <div>
              <h2 className="text-base font-semibold">Calendar &amp; Timeline</h2>
              <p className="text-xs text-slate-400">Click any date to inspect your day</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X size={18} />
          </button>
        </div>

        {/* Month Calendar with Activity Bubbles */}
        <div className="p-4 border-b border-sand/70 dark:border-slatebg-border space-y-3 bg-white/40 dark:bg-slatebg-card/40">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="p-1.5 rounded-lg hover:bg-linen dark:hover:bg-slatebg text-slate-500"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="text-sm font-semibold">
              {viewMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="p-1.5 rounded-lg hover:bg-linen dark:hover:bg-slatebg text-slate-500"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((w) => (
              <span key={w} className="text-[10px] font-medium text-slate-400 py-1">
                {w}
              </span>
            ))}

            {calendarCells.map((cell, idx) => {
              if (!cell.day || !cell.dateStr) {
                return <div key={`empty-${idx}`} className="h-9" />;
              }
              const stat = dayStats.get(cell.dateStr);
              const score = (stat?.completed ?? 0) * 10 + (stat?.focusMinutes ?? 0);
              const hasScheduled = (stat?.scheduled ?? 0) > 0;
              const hasHorizon = (stat?.horizon ?? 0) > 0;
              const isSelected = selectedDate === cell.dateStr;
              const isToday = todayStr === cell.dateStr;

              // Glossy / glass scaling bubble based on work done
              let bubbleClass =
                'w-8 h-8 hover:bg-linen dark:hover:bg-slatebg text-slate-600 dark:text-slate-300';
              if (score >= 60) {
                bubbleClass =
                  'w-8 h-8 bg-gradient-to-b from-sage/90 to-sage-dark/95 text-white font-semibold backdrop-blur-md border border-white/40 dark:border-white/20 shadow-[inset_0_1px_2px_rgba(255,255,255,0.55),0_3px_8px_rgba(127,166,138,0.35)]';
              } else if (score >= 25) {
                bubbleClass =
                  'w-7 h-7 bg-mint/75 dark:bg-sage/45 text-teal-950 dark:text-white font-medium backdrop-blur-sm border border-white/60 dark:border-sage/50 shadow-[inset_0_1px_2px_rgba(255,255,255,0.75),0_2px_6px_rgba(127,166,138,0.2)]';
              } else if (score > 0) {
                bubbleClass =
                  'w-6 h-6 bg-sage/20 dark:bg-sage/20 text-emerald-900 dark:text-sage font-medium backdrop-blur-sm border border-sage/35 shadow-[inset_0_1px_1px_rgba(255,255,255,0.65)]';
              }

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => setSelectedDate(cell.dateStr!)}
                  title={
                    [
                      score > 0
                        ? `${stat?.completed ?? 0} tasks, ${stat?.focusMinutes ?? 0}m focus`
                        : '',
                      hasScheduled ? `${stat?.scheduled} scheduled` : '',
                      hasHorizon ? `${stat?.horizon} horizon` : '',
                    ]
                      .filter(Boolean)
                      .join(' · ') || cell.dateStr
                  }
                  className="relative h-10 flex items-center justify-center"
                >
                  <span
                    className={`rounded-full flex items-center justify-center text-xs transition-all ${bubbleClass} ${
                      isSelected ? 'ring-2 ring-slate-800 dark:ring-white ring-offset-1 ring-offset-linen dark:ring-offset-slatebg' : ''
                    } ${isToday && !isSelected ? 'ring-1 ring-sage-dark' : ''}`}
                  >
                    {cell.day}
                  </span>
                  {(hasScheduled || hasHorizon) && (
                    <span className="absolute bottom-0.5 flex items-center gap-0.5">
                      {hasScheduled && (
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 dark:bg-butter" />
                      )}
                      {hasHorizon && (
                        <span className="w-1.5 h-1.5 rounded-full bg-sky-400 dark:bg-sky-pastel" />
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Calm Legend */}
          <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
            <div className="flex items-center gap-1.5">
              <span>Work bubble:</span>
              <span className="w-2 h-2 rounded-full bg-sage/20 border border-sage/35 inline-block" />
              <span className="w-3 h-3 rounded-full bg-mint/80 border border-white/60 shadow-xs inline-block" />
              <span className="w-3.5 h-3.5 rounded-full bg-gradient-to-b from-sage/90 to-sage-dark/95 border border-white/40 shadow-xs inline-block" />
              <span>More</span>
            </div>
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 dark:bg-butter inline-block" />
                <span>Scheduled</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400 dark:bg-sky-pastel inline-block" />
                <span>Horizon</span>
              </div>
            </div>
          </div>
        </div>

        {/* Selected Day Details */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {new Date(`${selectedDate}T00:00:00`).toLocaleDateString(undefined, {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
              })}
            </span>
            <div className="flex items-center gap-2 text-[11px]">
              <span className="px-2 py-0.5 rounded-full bg-mint-soft dark:bg-mint/15 text-teal-900 dark:text-mint font-medium">
                {dayCompletedCount} done
              </span>
              <span className="px-2 py-0.5 rounded-full bg-sky-soft dark:bg-sky-pastel/15 text-sky-900 dark:text-sky-pastel font-medium">
                {dayFocusMins}m focus
              </span>
            </div>
          </div>

          {/* Scheduled Tasks for Selected Date */}
          {scheduledForDay.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-butter">
                <Calendar size={12} /> Scheduled ({scheduledForDay.length})
              </h3>
              {scheduledForDay.map((t) => (
                <div key={t.id} className="calm-card px-3 py-2 text-xs flex items-center justify-between gap-2">
                  <span className="font-medium truncate">{t.title}</span>
                  <span className="text-slate-400 shrink-0">{t.category}</span>
                </div>
              ))}
            </div>
          )}

          {/* Horizon Target Dates for Selected Date */}
          {horizonForDay.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-pastel">
                <Compass size={12} /> Horizon ({horizonForDay.length})
              </h3>
              {horizonForDay.map((g) => (
                <div key={g.id} className="calm-card px-3 py-2 text-xs flex items-center justify-between gap-2">
                  <span className="font-medium truncate">{g.title}</span>
                  <span className="text-slate-400 shrink-0">{LANE_LABELS[g.lane] ?? g.lane}</span>
                </div>
              ))}
            </div>
          )}

          {/* Reflection for Selected Date */}
          {reflectionForDay && (reflectionForDay.notes || reflectionForDay.mood) && (
            <div className="calm-card p-3 space-y-1 bg-sage-soft/40 dark:bg-sage/10 border-sage/30">
              <div className="flex items-center justify-between text-[11px] text-sage-dark dark:text-sage font-medium">
                <span className="inline-flex items-center gap-1">
                  <MoonStar size={12} /> Reflection
                </span>
                <span className="capitalize">{reflectionForDay.mood}</span>
              </div>
              {reflectionForDay.notes && (
                <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                  {reflectionForDay.notes}
                </p>
              )}
            </div>
          )}

          {/* Chronological Timeline */}
          {events.length === 0 ? (
            <div className="text-center text-xs text-slate-400 py-6">
              {scheduledForDay.length === 0 && horizonForDay.length === 0
                ? 'No completed tasks or focus sessions logged on this day.'
                : 'No completed activity logged yet for this date.'}
            </div>
          ) : (
            <div className="relative pl-6 space-y-3 before:content-[''] before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-px before:bg-sand dark:before:bg-slatebg-border">
              {events.map((ev) => (
                <div key={ev.id} className="relative">
                  <span
                    className={`absolute -left-6 top-1 w-5 h-5 rounded-full flex items-center justify-center border ${
                      ev.type === 'task'
                        ? 'bg-mint-soft border-mint text-teal-800 dark:bg-mint/20 dark:text-mint'
                        : 'bg-sky-soft border-sky-pastel text-sky-900 dark:bg-sky-pastel/20 dark:text-sky-pastel'
                    }`}
                  >
                    {ev.type === 'task' ? <CheckCircle2 size={11} /> : <Clock size={11} />}
                  </span>
                  <div className="calm-card p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium">{ev.title}</span>
                      <span className="text-[11px] text-slate-400 tabular-nums">{ev.time}</span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">{ev.subtitle}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
