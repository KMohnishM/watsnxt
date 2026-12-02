import React, { useMemo, useState } from 'react';
import { X, CheckCircle2, Clock, History } from 'lucide-react';
import { getLocalDateStr, useStore } from '../context/StoreContext';

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function TimelineDrawer({ open, onClose }: Props) {
  const { tasks, focusSessions } = useStore();
  const [selectedDate, setSelectedDate] = useState(() => getLocalDateStr());

  const events = useMemo(() => {
    const items: { id: string; time: string; timestamp: number; type: 'task' | 'focus'; title: string; subtitle: string }[] = [];

    tasks.forEach((t) => {
      if (t.status === 'completed' && t.completed_at?.startsWith(selectedDate)) {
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

    return items.sort((a, b) => b.timestamp - a.timestamp);
  }, [tasks, focusSessions, selectedDate]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/30 backdrop-blur-xs">
      <div className="w-full max-w-md bg-linen dark:bg-slatebg border-l border-sand dark:border-slatebg-border h-full flex flex-col shadow-2xl">
        <div className="p-5 border-b border-sand dark:border-slatebg-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History size={18} className="text-sage-dark dark:text-sage" />
            <div>
              <h2 className="text-base font-semibold">Personal Timeline</h2>
              <p className="text-xs text-slate-400">How your day unfolded</p>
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

        <div className="p-4 border-b border-sand/70 dark:border-slatebg-border flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Date</span>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="calm-input py-1.5 px-3 text-xs"
          />
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {events.length === 0 ? (
            <div className="text-center text-xs text-slate-400 py-12">
              No completed tasks or focus sessions logged on {selectedDate}.
            </div>
          ) : (
            <div className="relative pl-6 space-y-4 before:content-[''] before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-px before:bg-sand dark:before:bg-slatebg-border">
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
