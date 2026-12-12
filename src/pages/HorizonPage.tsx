import React, { useMemo, useState } from 'react';
import {
  Plus,
  Check,
  Trash2,
  Archive,
  ChevronDown,
  ChevronRight,
  Calendar,
  Compass,
  Sparkles,
  RotateCcw,
  Edit3,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Goal, GoalLane } from '../types';

const LANES: { id: GoalLane; title: string; subtitle: string; badgeClass: string }[] = [
  {
    id: 'month',
    title: 'This Month',
    subtitle: 'Active commitments for the current month',
    badgeClass: 'bg-sage-soft text-emerald-900 dark:bg-sage/20 dark:text-sage',
  },
  {
    id: 'quarter',
    title: 'This Quarter',
    subtitle: 'Medium-term objectives on the radar',
    badgeClass: 'bg-sky-soft text-sky-900 dark:bg-sky-pastel/20 dark:text-sky-pastel',
  },
  {
    id: 'someday',
    title: 'Someday',
    subtitle: 'Aspirations & ideas — zero deadline pressure',
    badgeClass: 'bg-apricot-soft text-amber-900 dark:bg-apricot/20 dark:text-apricot',
  },
];

export default function HorizonPage() {
  const {
    goals,
    milestones,
    addGoal,
    updateGoal,
    deleteGoal,
    addMilestone,
    updateMilestone,
    deleteMilestone,
  } = useStore();

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [why, setWhy] = useState('');
  const [description, setDescription] = useState('');
  const [lane, setLane] = useState<GoalLane>('month');
  const [targetDate, setTargetDate] = useState('');

  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [milestoneInputs, setMilestoneInputs] = useState<Record<string, string>>({});
  const [draggedGoalId, setDraggedGoalId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [editGoalTitle, setEditGoalTitle] = useState('');
  const [editGoalWhy, setEditGoalWhy] = useState('');
  const [editGoalDesc, setEditGoalDesc] = useState('');
  const [editGoalDate, setEditGoalDate] = useState('');

  const activeGoals = useMemo(() => goals.filter((g) => !g.archived), [goals]);
  const archivedGoals = useMemo(() => goals.filter((g) => g.archived), [goals]);

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const created = await addGoal({
      title: title.trim(),
      why: why.trim(),
      description: description.trim(),
      lane,
      target_date: lane === 'someday' ? '' : targetDate,
    });
    setExpandedIds((prev) => ({ ...prev, [created.id]: true }));
    setTitle('');
    setWhy('');
    setDescription('');
    setTargetDate('');
    setShowForm(false);
  };

  const handleAddMilestone = async (goalId: string, e: React.FormEvent) => {
    e.preventDefault();
    const val = (milestoneInputs[goalId] ?? '').trim();
    if (!val) return;
    await addMilestone(goalId, val);
    setMilestoneInputs((prev) => ({ ...prev, [goalId]: '' }));
  };

  const handleDropOnLane = async (targetLane: GoalLane) => {
    if (!draggedGoalId) return;
    const goal = goals.find((g) => g.id === draggedGoalId);
    setDraggedGoalId(null);
    if (!goal || goal.lane === targetLane) return;
    await updateGoal(goal.id, {
      lane: targetLane,
      target_date: targetLane === 'someday' ? '' : goal.target_date,
    });
  };

  const startEditGoal = (g: Goal) => {
    setEditingGoalId(g.id);
    setEditGoalTitle(g.title);
    setEditGoalWhy(g.why);
    setEditGoalDesc(g.description);
    setEditGoalDate(g.target_date);
    setExpandedIds((prev) => ({ ...prev, [g.id]: true }));
  };

  const saveEditGoal = async (id: string) => {
    if (!editGoalTitle.trim()) return;
    await updateGoal(id, {
      title: editGoalTitle.trim(),
      why: editGoalWhy.trim(),
      description: editGoalDesc.trim(),
      target_date: editGoalDate,
    });
    setEditingGoalId(null);
  };

  const renderGoalCard = (goal: Goal) => {
    const goalMilestones = milestones.filter((m) => m.goal_id === goal.id);
    const completedCount = goalMilestones.filter((m) => m.completed).length;
    const totalCount = goalMilestones.length;
    const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
    const isExpanded = expandedIds[goal.id] ?? false;
    const isEditing = editingGoalId === goal.id;

    if (isEditing) {
      return (
        <div key={goal.id} className="calm-card p-4 space-y-2.5">
          <input
            type="text"
            value={editGoalTitle}
            onChange={(e) => setEditGoalTitle(e.target.value)}
            placeholder="Goal title"
            className="calm-input w-full"
            autoFocus
          />
          <input
            type="text"
            value={editGoalWhy}
            onChange={(e) => setEditGoalWhy(e.target.value)}
            placeholder="Why this matters"
            className="calm-input w-full text-xs"
          />
          <textarea
            value={editGoalDesc}
            onChange={(e) => setEditGoalDesc(e.target.value)}
            placeholder="Description or notes..."
            rows={2}
            className="calm-input w-full text-xs resize-none"
          />
          {goal.lane !== 'someday' && (
            <input
              type="date"
              value={editGoalDate}
              onChange={(e) => setEditGoalDate(e.target.value)}
              className="calm-input w-full text-xs"
            />
          )}
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setEditingGoalId(null)}
              className="px-3 py-1 text-xs rounded-lg text-slate-500 hover:bg-linen dark:hover:bg-slatebg"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => saveEditGoal(goal.id)}
              className="px-3 py-1 text-xs rounded-lg bg-sage text-white font-medium hover:bg-sage-dark"
            >
              Save
            </button>
          </div>
        </div>
      );
    }

    return (
      <div
        key={goal.id}
        draggable
        onDragStart={() => setDraggedGoalId(goal.id)}
        className="calm-card p-4 space-y-3 cursor-grab active:cursor-grabbing hover:border-sage/50"
      >
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => setExpandedIds((prev) => ({ ...prev, [goal.id]: !isExpanded }))}
            className="flex items-start gap-2 text-left flex-1 min-w-0"
          >
            <span className="mt-0.5 text-slate-400">
              {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold leading-snug">{goal.title}</h3>
              {goal.why && (
                <p className="text-xs text-sage-dark dark:text-sage mt-0.5 italic">
                  Why: {goal.why}
                </p>
              )}
            </div>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => startEditGoal(goal)}
              title="Edit goal"
              className="p-1 text-slate-400 hover:text-sage-dark rounded-lg"
            >
              <Edit3 size={14} />
            </button>
            <button
              type="button"
              onClick={() => updateGoal(goal.id, { archived: true })}
              title="Archive goal"
              className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
            >
              <Archive size={14} />
            </button>
            <button
              type="button"
              onClick={() => deleteGoal(goal.id)}
              title="Delete goal"
              className="p-1 text-slate-400 hover:text-rose-600 rounded-lg"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        {/* Target date & milestone progress (gentle for Someday) */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          {goal.target_date ? (
            <span className="inline-flex items-center gap-1">
              <Calendar size={12} /> {goal.target_date}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1">
              {goal.lane === 'someday' ? (
                <>
                  <Sparkles size={12} className="text-apricot" /> Open aspiration
                </>
              ) : (
                'No target date'
              )}
            </span>
          )}
          {totalCount > 0 && (
            <span className="tabular-nums">
              {completedCount}/{totalCount} steps
            </span>
          )}
        </div>

        {totalCount > 0 && (
          <div className="w-full h-1.5 rounded-full bg-linen dark:bg-slatebg overflow-hidden">
            <div
              className="h-full bg-sage rounded-full transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        )}

        {isExpanded && (
          <div className="pt-2 border-t border-sand/60 dark:border-slatebg-border space-y-3">
            {goal.description && (
              <p className="text-xs text-slate-500 dark:text-slate-400 whitespace-pre-wrap">
                {goal.description}
              </p>
            )}

            {/* Move lane buttons (great for mobile/touch) */}
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[11px] text-slate-400 mr-1">Lane:</span>
              {LANES.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => updateGoal(goal.id, { lane: l.id })}
                  className={`text-[11px] px-2 py-0.5 rounded-full transition-colors ${
                    goal.lane === l.id
                      ? l.badgeClass + ' font-medium'
                      : 'text-slate-400 hover:bg-linen dark:hover:bg-slatebg'
                  }`}
                >
                  {l.title}
                </button>
              ))}
            </div>

            {/* Milestones */}
            <div className="space-y-1.5">
              {goalMilestones.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 text-xs py-1 px-2 rounded-lg hover:bg-linen/70 dark:hover:bg-slatebg"
                >
                  <button
                    type="button"
                    onClick={() => updateMilestone(m.id, { completed: !m.completed })}
                    className="flex items-center gap-2 text-left flex-1 min-w-0"
                  >
                    <span
                      className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                        m.completed
                          ? 'bg-sage border-sage text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {m.completed && <Check size={10} strokeWidth={3} />}
                    </span>
                    <span className={m.completed ? 'line-through text-slate-400' : ''}>
                      {m.title}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteMilestone(m.id)}
                    className="text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}

              <form onSubmit={(e) => handleAddMilestone(goal.id, e)} className="flex gap-1.5 pt-1">
                <input
                  type="text"
                  value={milestoneInputs[goal.id] ?? ''}
                  onChange={(e) =>
                    setMilestoneInputs((prev) => ({ ...prev, [goal.id]: e.target.value }))
                  }
                  placeholder="Add milestone step..."
                  className="calm-input flex-1 min-w-0 py-1.5 px-2.5 text-xs"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1.5 rounded-xl bg-sage-soft dark:bg-sage/20 text-sage-dark dark:text-sage text-xs font-medium hover:bg-sage hover:text-white transition-colors"
                >
                  Add
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-sage-dark dark:text-sage">
            Long-Term Planning &amp; Aspirations
          </p>
          <h1 className="text-2xl font-semibold tracking-tight mt-0.5">Where are you heading?</h1>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sage hover:bg-sage-dark text-white text-sm font-medium transition-colors self-start sm:self-auto"
        >
          <Plus size={16} /> New Horizon Item
        </button>
      </div>

      {/* Add Goal Form */}
      {showForm && (
        <form onSubmit={handleCreateGoal} className="calm-card p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Goal or aspiration (e.g. Learn Japanese, Ship side project)"
              className="calm-input"
              required
            />
            <input
              type="text"
              value={why}
              onChange={(e) => setWhy(e.target.value)}
              placeholder="Why this matters (one-line anchor)"
              className="calm-input"
            />
          </div>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional notes or vision..."
            rows={2}
            className="calm-input w-full resize-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {LANES.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLane(l.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                    lane === l.id
                      ? l.badgeClass + ' ring-1 ring-sage/40'
                      : 'bg-linen dark:bg-slatebg text-slate-500'
                  }`}
                >
                  {l.title}
                </button>
              ))}
              {lane !== 'someday' && (
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="calm-input py-1 px-2.5 text-xs"
                />
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-3 py-1.5 text-xs rounded-xl text-slate-500 hover:bg-linen dark:hover:bg-slatebg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs rounded-xl bg-sage text-white font-medium hover:bg-sage-dark"
              >
                Create
              </button>
            </div>
          </div>
        </form>
      )}

      {/* 3 Planning Lanes */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {LANES.map((l) => {
          const laneGoals = activeGoals.filter((g) => g.lane === l.id);
          return (
            <div
              key={l.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDropOnLane(l.id)}
              className="rounded-2xl bg-white/50 dark:bg-slatebg-card/50 border border-sand/80 dark:border-slatebg-border p-4 space-y-3 min-h-[260px]"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${l.badgeClass}`}>
                    {l.title}
                  </span>
                  <span className="text-xs text-slate-400">{laneGoals.length}</span>
                </div>
                <p className="text-xs text-slate-400 mt-1.5">{l.subtitle}</p>
              </div>

              <div className="space-y-3">
                {laneGoals.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-sand dark:border-slatebg-border p-6 text-center text-xs text-slate-400">
                    <Compass size={18} className="mx-auto mb-1.5 opacity-50" />
                    Drop or add a {l.title.toLowerCase()} item
                  </div>
                ) : (
                  laneGoals.map(renderGoalCard)
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Archived Goals */}
      {archivedGoals.length > 0 && (
        <div className="pt-2">
          <button
            type="button"
            onClick={() => setShowArchived((s) => !s)}
            className="flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
          >
            {showArchived ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            Archived ({archivedGoals.length})
          </button>
          {showArchived && (
            <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {archivedGoals.map((g) => (
                <div
                  key={g.id}
                  className="calm-card p-3.5 flex items-center justify-between gap-2 opacity-75"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{g.title}</p>
                    <p className="text-xs text-slate-400 capitalize">{g.lane}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => updateGoal(g.id, { archived: false })}
                      title="Restore"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-sage-dark"
                    >
                      <RotateCcw size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteGoal(g.id)}
                      title="Delete permanently"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
