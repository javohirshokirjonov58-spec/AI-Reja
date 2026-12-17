export type Priority = 'low' | 'medium' | 'high' | 'critical';
export type TaskStatus = 'pending' | 'in_progress' | 'completed';
export type DelayRiskLevel = 'safe' | 'tight' | 'at_risk' | 'overdue';
export type ScheduleStartMode = 'full_day' | 'from_now';

export interface Task {
  id: string;
  ownerId: string;
  title: string;
  description?: string;
  deadline: string; // ISO string or YYYY-MM-DDTHH:mm
  durationMinutes: number; // 5..480
  priority: Priority;
  status: TaskStatus;
  category: string;
  completedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface BusySlot {
  id: string;
  ownerId: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  recurringDaily: boolean;
  createdAt?: string;
}

export interface PlannerPreferences {
  workStart: string; // HH:MM
  workEnd: string; // HH:MM
  breakMinutes: number; // 0..60
}

export interface ScheduledTaskBlock {
  kind: 'task';
  task: Task;
  startMinute: number;
  endMinute: number;
  startTime: string;
  endTime: string;
  risk: DelayRiskLevel;
  slackMinutes: number;
  riskReason: string;
}

export interface ScheduledBusyBlock {
  kind: 'busy';
  slot: BusySlot;
  startMinute: number;
  endMinute: number;
  startTime: string;
  endTime: string;
}

export type TimelineBlock = ScheduledTaskBlock | ScheduledBusyBlock;

export interface UnscheduledTaskRisk {
  task: Task;
  risk: DelayRiskLevel;
  reason: string;
}

export interface DailyScheduleResult {
  date: string;
  blocks: TimelineBlock[];
  unscheduled: UnscheduledTaskRisk[];
  totalWorkMinutes: number;
  busyMinutes: number;
  scheduledTaskMinutes: number;
  freeMinutes: number;
  atRiskCount: number;
  overdueCount: number;
}

export interface PlannerStatistics {
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  inProgressTasks: number;
  overdueTasks: number;
  atRiskTasks: number;
  completionRate: number;
  totalEstimatedMinutes: number;
  completedMinutes: number;
  byPriority: Record<Priority, { total: number; completed: number }>;
}

export interface PlannerNotification {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  message: string;
  taskId?: string;
  timestamp: string;
}

export interface AIScheduleInsight {
  summary: string;
  recommendations: string[];
  focusTip: string;
}
