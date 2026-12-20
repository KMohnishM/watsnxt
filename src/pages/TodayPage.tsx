import React, { useMemo, useState } from 'react';
import {
  Check,
  Sparkles,
  Pin,
  Plus,
  Sun,
  MoonStar,
  Trash2,
  Archive,
  CalendarOff,
  ChevronDown,
  ChevronRight,
  StickyNote,
  ArrowRight,
  Edit3,
  Bell,
  Calendar,
} from 'lucide-react';
import { getLocalDateStr, useStore } from '../context/StoreContext';
import { Task, TaskCategory, TaskEffort } from '../types';

const CATEGORIES: TaskCategory[] = ['Work', 'Personal', 'Errands', 'Health'];
const EFFORTS: TaskEffort[] = ['Quick', 'Normal', 'Deep'];

const CATEGORY_STYLES: Record<TaskCategory, string> = {
  Work: 'bg-sky-soft text-sky-900 dark:bg-sky-pastel/15 dark:text-sky-pastel border-sky-pastel/40',
  Personal: 'bg-sage-soft text-emerald-900 dark:bg-sage/15 dark:text-sage border-sage/40',
  Errands: 'bg-apricot-soft text-amber-900 dark:bg-apricot/15 dark:text-apricot border-apricot/40',
  Health: 'bg-mint-soft text-teal-900 dark:bg-mint/15 dark:text-mint border-mint/40',
};

const EFFORT_STYLES: Record<TaskEffort, string> = {
  Quick: 'bg-butter-soft text-amber-900 dark:bg-butter/15 dark:text-butter',
  Normal: 'bg-linen text-slate-600 dark:bg-slatebg dark:text-slate-300',
  Deep: 'bg-apricot-soft text-orange-900 dark:bg-apricot/15 dark:text-apricot',
};

interface TodayPageProps {
  onOpenReflection: () => void;
}

export default function TodayPage({ onOpenReflection }: TodayPageProps) {
  const { tasks, addTask, updateTask, deleteTask } = useStore();
  const todayStr = getLocalDateStr();
  const tomorrowStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return getLocalDateStr(d);
  }, []);

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [showNotesInput, setShowNotesInput] = useState(false);
  const [scheduleDate, setScheduleDate] = useState(todayStr);
  const [reminderTime, setReminderTime] = useState('');
  const [category, setCategory] = useState<TaskCategory>('Personal');
  const [effort, setEffort] = useState<TaskEffort>('Normal');
  const [filterCategory, setFilterCategory] = useState<TaskCategory | 'All'>('All');

  const [showYesterday, setShowYesterday] = useState(true);
  const [showUpcoming, setShowUpcoming] = useState(false);
  const [showNotToday, setShowNotToday] = useState(false);
  const [showCompleted, setShowCompleted] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editCategory, setEditCategory] = useState<TaskCategory>('Personal');
  const [editEffort, setEditEffort] = useState<TaskEffort>('Normal');
  const [editScheduledDate, setEditScheduledDate] = useState(todayStr);
  const [editReminderTime, setEditReminderTime] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Partition tasks cleanly
  const { yesterdayTasks, oneThing, upNextTasks, todayPending, upcomingTasks, notTodayTasks, completedToday } =
    useMemo(() => {
      const pending = tasks.filter((t) => t.status === 'pending');
      const yesterday = pending.filter(
        (t) => t.scheduled_date !== '' && t.scheduled_date < todayStr
      );
      const forToday = pending.filter((t) => t.scheduled_date === todayStr);
      const filteredToday =
        filterCategory === 'All'
          ? forToday
          : forToday.filter((t) => t.category === filterCategory);

      const one = filteredToday.find((t) => t.is_one_thing) ?? null;
      const upNext = filteredToday.filter((t) => t.is_up_next && !t.is_one_thing).slice(0, 3);
      const rest = filteredToday.filter((t) => !t.is_one_thing && !upNext.some((u) => u.id === t.id));
      const upcoming = pending
        .filter((t) => t.scheduled_date > todayStr)
        .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date));
      const notToday = pending.filter((t) => t.scheduled_date === '');
      const doneToday = tasks.filter(
        (t) =>
          t.status === 'completed' &&
          (t.completed_at?.startsWith(todayStr) || t.scheduled_date === todayStr)
      );

      return {
        yesterdayTasks: yesterday,
        oneThing: one,
        upNextTasks: upNext,
        todayPending: rest,
        upcomingTasks: upcoming,
        notTodayTasks: notToday,
        completedToday: doneToday,
      };
    }, [tasks, todayStr, filterCategory]);

  const totalTodayCount =
    (oneThing ? 1 : 0) + upNextTasks.length + todayPending.length + completedToday.length;
  const progressPct = totalTodayCount > 0 ? Math.round((completedToday.length / totalTodayCount) * 100) : 0;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const targetDate = scheduleDate || todayStr;
      const reminderIso = reminderTime
        ? new Date(`${targetDate}T${reminderTime}:00`).toISOString()
        : '';
      await addTask({
        title: trimmed,
        notes: notes.trim(),
        category,
        effort,
        scheduled_date: targetDate,
        reminder_at: reminderIso,
      });
      setTitle('');
      setNotes('');
      setReminderTime('');
      setScheduleDate(todayStr);
      setShowNotesInput(false);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to add task. Check connection.');
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (task: Task) => {
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditNotes(task.notes);
    setEditCategory(task.category);
    setEditEffort(task.effort);
    setEditScheduledDate(task.scheduled_date || todayStr);
    if (task.reminder_at) {
      const d = new Date(task.reminder_at);
      if (!isNaN(d.getTime())) {
        setEditReminderTime(
          `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
        );
      } else {
        setEditReminderTime('');
      }
    } else {
      setEditReminderTime('');
    }
  };

  const saveEdit = async (id: string) => {
    if (!editTitle.trim()) return;
    setErrorMsg(null);
    try {
      const targetDate = editScheduledDate || todayStr;
      const reminderIso = editReminderTime
        ? new Date(`${targetDate}T${editReminderTime}:00`).toISOString()
        : '';
      await updateTask(id, {
        title: editTitle.trim(),
        notes: editNotes.trim(),
        category: editCategory,
        effort: editEffort,
        scheduled_date: targetDate,
        reminder_at: reminderIso,
      });
      setEditingId(null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to update task.');
    }
  };

  const toggleComplete = async (task: Task) => {
    const next = task.status === 'completed' ? 'pending' : 'completed';
    await updateTask(task.id, { status: next });
  };

  const renderTaskRow = (task: Task, variant: 'normal' | 'one' | 'upnext' = 'normal') => {
    const isEditing = editingId === task.id;
    const isDone = task.status === 'completed';

    return (
      <div
        key={task.id}
        className={`group rounded-2xl border p-3.5 transition-all duration-200 ${
          variant === 'one'
            ? 'bg-sage-soft/60 dark:bg-sage/10 border-sage/50 shadow-sm'
            : variant === 'upnext'
            ? 'bg-butter-soft/50 dark:bg-butter/5 border-butter/70 dark:border-butter/25'
            : 'bg-white dark:bg-slatebg-card border-sand dark:border-slatebg-border hover:border-sage/50'
        }`}
      >
        {isEditing ? (
          <div className="space-y-2">
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="calm-input w-full"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') saveEdit(task.id);
                if (e.key === 'Escape') setEditingId(null);
              }}
            />
            <textarea
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              placeholder="Optional notes..."
              rows={2}
              className="calm-input w-full resize-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-1">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setEditCategory(cat)}
                    className={`text-[11px] px-2 py-0.5 rounded-full border ${
                      editCategory === cat
                        ? CATEGORY_STYLES[cat] + ' font-medium ring-1 ring-sage/40'
                        : 'border-sand dark:border-slatebg-border text-slate-400'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1">
                {EFFORTS.map((eff) => (
                  <button
                    key={eff}
                    type="button"
                    onClick={() => setEditEffort(eff)}
                    className={`text-[11px] px-2 py-0.5 rounded-full ${
                      editEffort === eff
                        ? EFFORT_STYLES[eff] + ' font-medium ring-1 ring-sand dark:ring-slate-600'
                        : 'text-slate-400'
                    }`}
                  >
                    {eff}
                  </button>
                ))}
              </div>
              <label className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                <Calendar size={12} />
                <input
                  type="date"
                  value={editScheduledDate}
                  onChange={(e) => setEditScheduledDate(e.target.value)}
                  className="calm-input py-0.5 px-2 text-[11px]"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                <Bell size={12} />
                <input
                  type="time"
                  value={editReminderTime}
                  onChange={(e) => setEditReminderTime(e.target.value)}
                  className="calm-input py-0.5 px-2 text-[11px]"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="px-3 py-1 text-xs rounded-lg text-slate-500 hover:bg-linen dark:hover:bg-slatebg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => saveEdit(task.id)}
                className="px-3 py-1 text-xs rounded-lg bg-sage text-white font-medium hover:bg-sage-dark"
              >
                Save
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => toggleComplete(task)}
              aria-label={isDone ? 'Mark pending' : 'Mark complete'}
              className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-all ${
                isDone
                  ? 'bg-sage border-sage text-white'
                  : 'border-slate-300 dark:border-slate-600 hover:border-sage'
              }`}
            >
              {isDone && <Check size={12} strokeWidth={3} />}
            </button>

            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`text-sm font-medium ${
                    isDone ? 'line-through text-slate-400 dark:text-slate-500' : ''
                  }`}
                >
                  {task.title}
                </span>
                <span
                  className={`text-[11px] px-2 py-0.5 rounded-full border ${
                    CATEGORY_STYLES[task.category]
                  }`}
                >
                  {task.category}
                </span>
                <span
                  className={`text-[11px] px-2 py-0.5 rounded-full ${EFFORT_STYLES[task.effort]}`}
                >
                  {task.effort}
                </span>
                {task.reminder_at && (
                  <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-sky-soft dark:bg-sky-pastel/15 text-sky-900 dark:text-sky-pastel">
                    <Bell size={10} />
                    {new Date(task.reminder_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                )}
              </div>
              {task.notes && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 whitespace-pre-wrap">
                  {task.notes}
                </p>
              )}
            </div>

            {!isDone && (
              <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                <button
                  type="button"
                  onClick={() => updateTask(task.id, { is_one_thing: !task.is_one_thing })}
                  title={task.is_one_thing ? 'Unset One Thing' : 'Set as One Thing'}
                  className={`p-1.5 rounded-lg transition-colors ${
                    task.is_one_thing
                      ? 'text-sage-dark bg-sage-soft dark:bg-sage/20'
                      : 'text-slate-400 hover:text-sage-dark hover:bg-linen dark:hover:bg-slatebg'
                  }`}
                >
                  <Sparkles size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => updateTask(task.id, { is_up_next: !task.is_up_next })}
                  title={task.is_up_next ? 'Unpin from Up Next' : 'Pin to Up Next'}
                  className={`p-1.5 rounded-lg transition-colors ${
                    task.is_up_next
                      ? 'text-amber-700 bg-butter-soft dark:bg-butter/20 dark:text-butter'
                      : 'text-slate-400 hover:text-amber-700 hover:bg-linen dark:hover:bg-slatebg'
                  }`}
                >
                  <Pin size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => startEdit(task)}
                  title="Edit task & notes"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-linen dark:hover:bg-slatebg"
                >
                  <Edit3 size={14} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateTask(task.id, {
                      scheduled_date: '',
                      is_one_thing: false,
                      is_up_next: false,
                    })
                  }
                  title="Not Today (move out of today without deleting)"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-orange-600 hover:bg-apricot-soft dark:hover:bg-slatebg"
                >
                  <CalendarOff size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => updateTask(task.id, { status: 'archived' })}
                  title="Archive"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-linen dark:hover:bg-slatebg"
                >
                  <Archive size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => deleteTask(task.id)}
                  title="Delete"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            )}

            {isDone && (
              <button
                type="button"
                onClick={() => deleteTask(task.id)}
                title="Delete"
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header + Subtle Progress */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-sage-dark dark:text-sage">
            {new Date().toLocaleDateString(undefined, {
              weekday: 'long',
              month: 'short',
              day: 'numeric',
            })}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight mt-0.5">What matters today?</h1>
        </div>
        <div className="flex items-center gap-3">
          {totalTodayCount > 0 && (
            <div className="flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400">
              <span>
                {completedToday.length} of {totalTodayCount} done
              </span>
              <div className="w-24 h-1.5 rounded-full bg-sand dark:bg-slatebg-border overflow-hidden">
                <div
                  className="h-full bg-sage rounded-full transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={onOpenReflection}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-slatebg-card border border-sand dark:border-slatebg-border hover:border-sage transition-colors"
          >
            <MoonStar size={14} className="text-sage-dark dark:text-sage" />
            End-of-Day Review
          </button>
        </div>
      </div>

      {/* Morning Reset: Unfinished from Yesterday */}
      {yesterdayTasks.length > 0 && (
        <div className="calm-card p-4 border-apricot/70 bg-apricot-soft/40 dark:bg-apricot/5">
          <button
            type="button"
            onClick={() => setShowYesterday((s) => !s)}
            className="w-full flex items-center justify-between text-left"
          >
            <div className="flex items-center gap-2">
              <Sun size={16} className="text-amber-600 dark:text-apricot" />
              <span className="text-sm font-medium">
                Morning Reset — {yesterdayTasks.length} unfinished from earlier
              </span>
            </div>
            {showYesterday ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </button>

          {showYesterday && (
            <div className="mt-3 space-y-2">
              {yesterdayTasks.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-2 bg-white/80 dark:bg-slatebg-card rounded-xl px-3 py-2 border border-sand/70 dark:border-slatebg-border"
                >
                  <span className="text-sm">{t.title}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateTask(t.id, { scheduled_date: todayStr })}
                      className="px-2.5 py-1 text-xs rounded-lg bg-sage-soft text-emerald-900 dark:bg-sage/20 dark:text-sage font-medium hover:bg-sage hover:text-white transition-colors"
                    >
                      Bring to Today
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateTask(t.id, {
                          scheduled_date: '',
                          is_one_thing: false,
                          is_up_next: false,
                        })
                      }
                      className="px-2.5 py-1 text-xs rounded-lg bg-linen dark:bg-slatebg text-slate-600 dark:text-slate-300 hover:bg-sand/60"
                    >
                      Not Today
                    </button>
                    <button
                      type="button"
                      onClick={() => updateTask(t.id, { status: 'archived' })}
                      className="px-2 py-1 text-xs rounded-lg text-slate-400 hover:text-rose-600"
                    >
                      Drop
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Quick Capture */}
      <form onSubmit={handleAdd} className="calm-card p-4 space-y-3">
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Capture a task for today..."
            className="calm-input flex-1 min-w-0 w-full sm:w-auto"
          />
          <div className="flex items-center gap-2 shrink-0 ml-auto sm:ml-0">
            <button
              type="button"
              onClick={() => setShowNotesInput((s) => !s)}
              title="Add task note"
              className={`p-2.5 rounded-xl border transition-colors shrink-0 ${
                showNotesInput
                  ? 'bg-sage-soft border-sage text-sage-dark'
                  : 'border-sand dark:border-slatebg-border text-slate-400 hover:text-slate-600'
              }`}
            >
              <StickyNote size={16} />
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-sage hover:bg-sage-dark text-white text-sm font-medium transition-colors disabled:opacity-60 shrink-0"
            >
              <Plus size={16} />
              {submitting ? 'Adding...' : 'Add'}
            </button>
          </div>
        </div>
        {errorMsg && (
          <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{errorMsg}</p>
        )}

        {showNotesInput && (
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional details or context..."
            rows={2}
            className="calm-input w-full resize-none"
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`text-xs px-2.5 py-1 rounded-full border transition-all ${
                  category === cat
                    ? CATEGORY_STYLES[cat] + ' font-medium ring-1 ring-sage/40'
                    : 'border-sand dark:border-slatebg-border text-slate-500 hover:bg-linen dark:hover:bg-slatebg'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 bg-linen dark:bg-slatebg rounded-full p-0.5 border border-sand dark:border-slatebg-border">
              <button
                type="button"
                onClick={() => setScheduleDate(todayStr)}
                className={`text-xs px-2.5 py-0.5 rounded-full transition-colors ${
                  scheduleDate === todayStr
                    ? 'bg-sage text-white font-medium'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setScheduleDate(tomorrowStr)}
                className={`text-xs px-2.5 py-0.5 rounded-full transition-colors ${
                  scheduleDate === tomorrowStr
                    ? 'bg-sage text-white font-medium'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                Tomorrow
              </button>
              <input
                type="date"
                value={scheduleDate}
                min={todayStr}
                onChange={(e) => setScheduleDate(e.target.value || todayStr)}
                title="Pick any date"
                className="bg-transparent text-xs px-1.5 py-0.5 text-slate-500 dark:text-slate-300 focus:outline-none cursor-pointer"
              />
            </div>
            <label
              title="Optional reminder time"
              className="inline-flex items-center gap-1 text-xs text-slate-400"
            >
              <Bell size={13} />
              <input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="calm-input py-1 px-2 text-xs"
              />
            </label>
            <div className="flex items-center gap-1">
              {EFFORTS.map((eff) => (
                <button
                  key={eff}
                  type="button"
                  onClick={() => setEffort(eff)}
                  className={`text-xs px-2.5 py-1 rounded-full transition-all ${
                    effort === eff
                      ? EFFORT_STYLES[eff] + ' font-medium ring-1 ring-sand dark:ring-slate-600'
                      : 'text-slate-400 hover:text-slate-600'
                  }`}
                >
                  {eff}
                </button>
              ))}
            </div>
          </div>
        </div>
      </form>

      {/* One Thing */}
      {oneThing && (
        <section className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sage-dark dark:text-sage">
            <Sparkles size={13} />
            One Thing
          </div>
          {renderTaskRow(oneThing, 'one')}
        </section>
      )}

      {/* Up Next (1-3 pinned) */}
      {upNextTasks.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-butter">
            <Pin size={13} />
            Up Next
          </div>
          <div className="space-y-2">{upNextTasks.map((t) => renderTaskRow(t, 'upnext'))}</div>
        </section>
      )}

      {/* Today's Queue + Category Filter */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Today&apos;s List ({todayPending.length})
          </h2>
          <div className="flex items-center gap-1">
            {(['All', ...CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCategory(cat)}
                className={`text-xs px-2.5 py-1 rounded-lg transition-colors ${
                  filterCategory === cat
                    ? 'bg-sage-soft dark:bg-sage/20 text-sage-dark dark:text-sage font-medium'
                    : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {todayPending.length === 0 && !oneThing && upNextTasks.length === 0 ? (
          <div className="calm-card p-8 text-center text-sm text-slate-400">
            Your slate is clear. Add what matters today above, or press{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-linen dark:bg-slatebg border border-sand dark:border-slatebg-border text-xs">
              Ctrl K
            </kbd>{' '}
            to jump anywhere.
          </div>
        ) : (
          <div className="space-y-2">{todayPending.map((t) => renderTaskRow(t, 'normal'))}</div>
        )}
      </section>

      {/* Upcoming (Scheduled for Tomorrow / Future Dates) */}
      {upcomingTasks.length > 0 && (
        <section className="pt-2">
          <button
            type="button"
            onClick={() => setShowUpcoming((s) => !s)}
            className="flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
          >
            {showUpcoming ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            Upcoming ({upcomingTasks.length})
          </button>
          {showUpcoming && (
            <div className="mt-2 space-y-2">
              {upcomingTasks.map((t) => {
                const isTomorrow = t.scheduled_date === tomorrowStr;
                const dateLabel = isTomorrow
                  ? 'Tomorrow'
                  : new Date(`${t.scheduled_date}T00:00:00`).toLocaleDateString(undefined, {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                    });
                return (
                  <div
                    key={t.id}
                    className="calm-card px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-butter-soft dark:bg-butter/15 text-amber-800 dark:text-butter font-medium">
                        {dateLabel}
                      </span>
                      <span className="text-sm text-slate-700 dark:text-slate-200 truncate">
                        {t.title}
                      </span>
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-full border ${
                          CATEGORY_STYLES[t.category]
                        }`}
                      >
                        {t.category}
                      </span>
                      {t.reminder_at && (
                        <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-sky-soft dark:bg-sky-pastel/15 text-sky-900 dark:text-sky-pastel">
                          <Bell size={10} />
                          {new Date(t.reminder_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateTask(t.id, { scheduled_date: todayStr })}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg bg-sage-soft dark:bg-sage/20 text-sage-dark dark:text-sage hover:bg-sage hover:text-white transition-colors"
                      >
                        Move to Today <ArrowRight size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteTask(t.id)}
                        className="p-1 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Not Today (Parked tasks removed from today's commitments without deletion) */}
      {notTodayTasks.length > 0 && (
        <section className="pt-2">
          <button
            type="button"
            onClick={() => setShowNotToday((s) => !s)}
            className="flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
          >
            {showNotToday ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            Not Today ({notTodayTasks.length})
          </button>
          {showNotToday && (
            <div className="mt-2 space-y-2">
              {notTodayTasks.map((t) => (
                <div
                  key={t.id}
                  className="calm-card px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-sm text-slate-600 dark:text-slate-300 truncate">
                      {t.title}
                    </span>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full border ${
                        CATEGORY_STYLES[t.category]
                      }`}
                    >
                      {t.category}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateTask(t.id, { scheduled_date: todayStr })}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg bg-sage-soft dark:bg-sage/20 text-sage-dark dark:text-sage hover:bg-sage hover:text-white transition-colors"
                    >
                      Move to Today <ArrowRight size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteTask(t.id)}
                      className="p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Completed Today */}
      {completedToday.length > 0 && (
        <section className="pt-1">
          <button
            type="button"
            onClick={() => setShowCompleted((s) => !s)}
            className="flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
          >
            {showCompleted ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            Completed Today ({completedToday.length})
          </button>
          {showCompleted && (
            <div className="mt-2 space-y-2 opacity-80">
              {completedToday.map((t) => renderTaskRow(t, 'normal'))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
