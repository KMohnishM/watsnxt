import React, { useEffect, useMemo, useState } from 'react';
import { X, MoonStar, CheckCircle2, Clock, CalendarArrowUp } from 'lucide-react';
import { getLocalDateStr, useStore } from '../context/StoreContext';

interface Props {
  open: boolean;
  onClose: () => void;
}

const MOODS = ['calm', 'focused', 'grateful', 'tired', 'scattered'];

export default function ReflectionModal({ open, onClose }: Props) {
  const { tasks, focusSessions, reflections, saveReflection, updateTask } = useStore();
  const todayStr = getLocalDateStr();

  const existing = reflections.find((r) => r.date === todayStr);
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [mood, setMood] = useState(existing?.mood ?? 'calm');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setNotes(existing?.notes ?? '');
      setMood(existing?.mood ?? 'calm');
    }
  }, [open, existing]);

  const { doneToday, pendingToday, focusMinutes } = useMemo(() => {
    const done = tasks.filter(
      (t) => t.status === 'completed' && t.completed_at?.startsWith(todayStr)
    );
    const pending = tasks.filter(
      (t) => t.status === 'pending' && t.scheduled_date === todayStr
    );
    const mins = Math.round(
      focusSessions
        .filter((s) => (s.ended_at || s.created_at).startsWith(todayStr))
        .reduce((acc, s) => acc + s.duration_seconds, 0) / 60
    );
    return { doneToday: done, pendingToday: pending, focusMinutes: mins };
  }, [tasks, focusSessions, todayStr]);

  if (!open) return null;

  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrowStr = getLocalDateStr(tomorrowDate);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveReflection(todayStr, notes, mood);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-xs">
      <div className="w-full max-w-lg calm-card p-6 space-y-5 max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MoonStar size={18} className="text-sage-dark dark:text-sage" />
            <div>
              <h2 className="text-base font-semibold">End-of-Day Reflection</h2>
              <p className="text-xs text-slate-400">Optional gentle wrap-up for {todayStr}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600">
            <X size={18} />
          </button>
        </div>

        {/* Snapshot */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-mint-soft/60 dark:bg-mint/10 border border-mint/50 p-3 flex items-center gap-2.5">
            <CheckCircle2 size={18} className="text-teal-800 dark:text-mint" />
            <div>
              <p className="text-lg font-semibold leading-none">{doneToday.length}</p>
              <p className="text-[11px] text-slate-500 mt-1">Tasks completed</p>
            </div>
          </div>
          <div className="rounded-xl bg-sky-soft/60 dark:bg-sky-pastel/10 border border-sky-pastel/50 p-3 flex items-center gap-2.5">
            <Clock size={18} className="text-sky-900 dark:text-sky-pastel" />
            <div>
              <p className="text-lg font-semibold leading-none">{focusMinutes}m</p>
              <p className="text-[11px] text-slate-500 mt-1">Focus logged</p>
            </div>
          </div>
        </div>

        {/* Pending Today -> Quick Reschedule */}
        {pendingToday.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Still Pending ({pendingToday.length})
            </h3>
            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
              {pendingToday.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-2 text-xs bg-linen/70 dark:bg-slatebg px-3 py-2 rounded-xl"
                >
                  <span className="truncate">{t.title}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateTask(t.id, { scheduled_date: tomorrowStr })}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sage-soft dark:bg-sage/20 text-sage-dark dark:text-sage hover:bg-sage hover:text-white transition-colors"
                    >
                      <CalendarArrowUp size={11} /> Tomorrow
                    </button>
                    <button
                      type="button"
                      onClick={() => updateTask(t.id, { scheduled_date: '', is_one_thing: false, is_up_next: false })}
                      className="px-2 py-1 rounded-lg text-slate-500 hover:bg-sand/60"
                    >
                      Not Today
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500">How did today feel?</label>
            <div className="flex flex-wrap gap-1.5">
              {MOODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMood(m)}
                  className={`px-3 py-1 rounded-full text-xs capitalize transition-all ${
                    mood === m
                      ? 'bg-sage text-white font-medium'
                      : 'bg-linen dark:bg-slatebg text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500">Personal notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="One win, one lesson, or anything to leave behind today..."
              rows={3}
              className="calm-input w-full resize-none"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs text-slate-500 hover:bg-linen dark:hover:bg-slatebg"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-sage hover:bg-sage-dark text-white text-xs font-medium"
            >
              {saving ? 'Saving...' : 'Save Reflection'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
