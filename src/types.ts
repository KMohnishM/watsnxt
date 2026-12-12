export type TaskCategory = 'Work' | 'Personal' | 'Errands' | 'Health';
export type TaskEffort = 'Quick' | 'Normal' | 'Deep';
export type TaskStatus = 'pending' | 'completed' | 'archived';

export interface Task {
  id: string;
  title: string;
  notes: string;
  status: TaskStatus;
  category: TaskCategory;
  effort: TaskEffort;
  is_one_thing: boolean;
  is_up_next: boolean;
  scheduled_date: string; // YYYY-MM-DD or '' for Not Today / backlog
  completed_at: string | null;
  sort_order: number;
  created_at: string;
  reminder_at?: string;
  reminder_sent?: boolean;
}

export type GoalLane = 'month' | 'quarter' | 'someday';

export interface Goal {
  id: string;
  title: string;
  description: string;
  why: string;
  lane: GoalLane;
  target_date: string;
  archived: boolean;
  sort_order: number;
  created_at: string;
  reminder_at?: string;
  reminder_sent?: boolean;
}

export interface Milestone {
  id: string;
  goal_id: string;
  title: string;
  completed: boolean;
  sort_order: number;
  created_at: string;
  reminder_at?: string;
  reminder_sent?: boolean;
}

export type FocusMode = 'countdown' | 'stopwatch';

export interface FocusSession {
  id: string;
  mode: FocusMode;
  duration_seconds: number;
  started_at: string;
  ended_at: string;
  note: string;
  created_at: string;
}

export interface ParkingLotItem {
  id: string;
  content: string;
  source: 'global' | 'focus';
  created_at: string;
}

export interface Reflection {
  date: string;
  notes: string;
  mood: string;
  updated_at: string;
}

export interface AppStatePayload {
  tasks: Task[];
  goals: Goal[];
  milestones: Milestone[];
  focusSessions: FocusSession[];
  parkingLot: ParkingLotItem[];
  reflections: Reflection[];
  scratchpad: string;
}

export type ActiveTab = 'today' | 'focus' | 'horizon';
