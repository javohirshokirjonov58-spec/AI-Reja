import type {
  BusySlot,
  DailyScheduleResult,
  DelayRiskLevel,
  PlannerNotification,
  PlannerPreferences,
  PlannerStatistics,
  Priority,
  ScheduleStartMode,
  ScheduledBusyBlock,
  ScheduledTaskBlock,
  Task,
  TimelineBlock,
  UnscheduledTaskRisk,
} from '../types/planner';

export const PRIORITY_WEIGHT: Record<Priority, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

export const PRIORITY_LABEL_UZ: Record<Priority, string> = {
  critical: 'Juda muhim',
  high: 'Yuqori',
  medium: "O'rta",
  low: 'Past',
};

export const RISK_LABEL_UZ: Record<DelayRiskLevel, string> = {
  safe: 'Xavfsiz',
  tight: "Tig'iz muddat",
  at_risk: 'Kechikish xavfi',
  overdue: 'Muddati o‘tgan',
};

export function parseTimeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return Math.max(0, Math.min(1440, h * 60 + m));
}

export function formatMinutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(1439, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  return formatLocalDate(dt);
}

export function buildDateTimeFromDateAndMinutes(dateStr: string, minutes: number): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  const h = Math.floor(minutes / 60);
  const min = minutes % 60;
  return new Date(y, m - 1, d, h, min, 0, 0);
}

/**
 * Computes a combined urgency + priority score so tasks with closer deadlines
 * and higher priority float cleanly to the top.
 */
export function calculateTaskSortScore(task: Task, referenceNow: Date): number {
  const deadlineMs = new Date(task.deadline).getTime();
  const nowMs = referenceNow.getTime();
  const hoursRemaining = Number.isFinite(deadlineMs)
    ? (deadlineMs - nowMs) / (1000 * 60 * 60)
    : 72;

  const priorityBonus = PRIORITY_WEIGHT[task.priority] * 28;
  // Overdue or imminent tasks receive higher urgency weight
  const urgencyScore = hoursRemaining <= 0
    ? 500 + Math.min(200, Math.abs(hoursRemaining) * 5)
    : Math.max(0, 300 - hoursRemaining * 3.5);

  // Active in-progress tasks receive a small continuity boost
  const inProgressBoost = task.status === 'in_progress' ? 20 : 0;

  return urgencyScore + priorityBonus + inProgressBoost;
}

/**
 * Sorts tasks deterministically by:
 * 1. Incomplete tasks before completed tasks
 * 2. Deadline proximity + priority weight (and earliest deadline tie-breaker)
 */
export function sortTasksByDeadlineAndPriority(
  tasks: Task[],
  referenceNow: Date = new Date(),
): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.status === 'completed' && b.status !== 'completed') return 1;
    if (a.status !== 'completed' && b.status === 'completed') return -1;

    if (a.status === 'completed' && b.status === 'completed') {
      return new Date(b.completedAt || b.deadline).getTime() - new Date(a.completedAt || a.deadline).getTime();
    }

    const deadlineA = new Date(a.deadline).getTime();
    const deadlineB = new Date(b.deadline).getTime();

    // If one is already overdue relative to referenceNow, prioritize it first by severity
    const aOverdue = deadlineA < referenceNow.getTime();
    const bOverdue = deadlineB < referenceNow.getTime();
    if (aOverdue && !bOverdue) return -1;
    if (!aOverdue && bOverdue) return 1;

    const scoreDiff = calculateTaskSortScore(b, referenceNow) - calculateTaskSortScore(a, referenceNow);
    if (Math.abs(scoreDiff) > 0.5) return scoreDiff;

    if (deadlineA !== deadlineB) return deadlineA - deadlineB;
    return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
  });
}

export function evaluateTaskRisk(
  task: Task,
  plannedEndDate: Date | null,
  referenceNow: Date,
): { risk: DelayRiskLevel; slackMinutes: number; reason: string } {
  const deadlineDate = new Date(task.deadline);
  const deadlineMs = deadlineDate.getTime();
  const nowMs = referenceNow.getTime();

  if (!Number.isFinite(deadlineMs)) {
    return { risk: 'safe', slackMinutes: 999, reason: 'Muddat belgilanmagan' };
  }

  if (task.status !== 'completed' && deadlineMs < nowMs) {
    const overdueMinutes = Math.round((nowMs - deadlineMs) / 60000);
    return {
      risk: 'overdue',
      slackMinutes: -overdueMinutes,
      reason: `Muddatidan ${formatDurationUz(overdueMinutes)} o‘tib ketgan`,
    };
  }

  if (!plannedEndDate) {
    const minsLeft = Math.round((deadlineMs - nowMs) / 60000);
    if (minsLeft < task.durationMinutes) {
      return {
        risk: 'at_risk',
        slackMinutes: minsLeft - task.durationMinutes,
        reason: 'Bugungi bo‘sh vaqt yetarli emas, muddat juda yaqin',
      };
    }
    return {
      risk: minsLeft < 180 ? 'tight' : 'safe',
      slackMinutes: minsLeft,
      reason: 'Keyingi bo‘sh oynaga qoldirildi',
    };
  }

  const slackMinutes = Math.round((deadlineMs - plannedEndDate.getTime()) / 60000);
  if (slackMinutes < 0) {
    return {
      risk: 'at_risk',
      slackMinutes,
      reason: `Reja bo‘yicha muddatdan ${formatDurationUz(Math.abs(slackMinutes))} kech tugaydi`,
    };
  }
  if (slackMinutes <= 60) {
    return {
      risk: 'tight',
      slackMinutes,
      reason: `Muddatgacha atigi ${formatDurationUz(slackMinutes)} zaxira qoladi`,
    };
  }
  return {
    risk: 'safe',
    slackMinutes,
    reason: `Muddatidan ${formatDurationUz(slackMinutes)} oldin yakunlanadi`,
  };
}

export function formatDurationUz(minutes: number): string {
  const abs = Math.max(0, Math.round(minutes));
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  if (h > 0 && m > 0) return `${h} soat ${m} daq`;
  if (h > 0) return `${h} soat`;
  return `${m} daq`;
}

interface Interval {
  start: number;
  end: number;
}

function mergeBusyIntervals(intervals: Interval[]): Interval[] {
  if (intervals.length === 0) return [];
  const sorted = [...intervals].sort((a, b) => a.start - b.start);
  const merged: Interval[] = [{ ...sorted[0] }];
  for (let i = 1; i < sorted.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = sorted[i];
    if (curr.start <= prev.end) {
      prev.end = Math.max(prev.end, curr.end);
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
}

/**
 * Generates an optimal daily schedule for `targetDate` by:
 * 1. Carving out BusySlots inside [workStart, workEnd]
 * 2. Sorting active tasks by deadline + priority
 * 3. Assigning tasks greedily into the earliest valid free interval with break buffer
 * 4. Flagging delay risks and unscheduled overflow tasks
 */
export function generateDailySchedule(
  tasks: Task[],
  busySlots: BusySlot[],
  preferences: PlannerPreferences,
  targetDate: string,
  referenceNow: Date = new Date(),
  startMode: ScheduleStartMode = 'full_day',
): DailyScheduleResult {
  const workStartMin = parseTimeToMinutes(preferences.workStart);
  const workEndMin = Math.max(workStartMin + 30, parseTimeToMinutes(preferences.workEnd));
  const breakMin = Math.max(0, Math.min(60, preferences.breakMinutes));

  const isToday = targetDate === formatLocalDate(referenceNow);
  const nowMinutes = referenceNow.getHours() * 60 + referenceNow.getMinutes();
  const roundedNowMin = Math.ceil(nowMinutes / 5) * 5;

  const effectiveStartMin =
    isToday && startMode === 'from_now' && roundedNowMin > workStartMin
      ? Math.min(workEndMin, roundedNowMin)
      : workStartMin;

  // Filter busy slots active for targetDate
  const dayBusySlots = busySlots
    .filter((slot) => slot.recurringDaily || slot.date === targetDate)
    .map((slot) => {
      const startMinute = Math.max(workStartMin, parseTimeToMinutes(slot.startTime));
      const endMinute = Math.min(workEndMin, parseTimeToMinutes(slot.endTime));
      return { slot, startMinute, endMinute };
    })
    .filter((item) => item.endMinute > item.startMinute)
    .sort((a, b) => a.startMinute - b.startMinute);

  const busyBlocks: ScheduledBusyBlock[] = dayBusySlots.map((item) => ({
    kind: 'busy',
    slot: item.slot,
    startMinute: item.startMinute,
    endMinute: item.endMinute,
    startTime: formatMinutesToTime(item.startMinute),
    endTime: formatMinutesToTime(item.endMinute),
  }));

  const blockedIntervals = mergeBusyIntervals(
    dayBusySlots
      .map((item) => ({
        start: Math.max(effectiveStartMin, item.startMinute),
        end: item.endMinute,
      }))
      .filter((i) => i.end > i.start),
  );

  // Compute free intervals within [effectiveStartMin, workEndMin]
  const freeIntervals: Interval[] = [];
  let cursor = effectiveStartMin;
  for (const blocked of blockedIntervals) {
    if (blocked.start > cursor) {
      freeIntervals.push({ start: cursor, end: blocked.start });
    }
    cursor = Math.max(cursor, blocked.end);
  }
  if (cursor < workEndMin) {
    freeIntervals.push({ start: cursor, end: workEndMin });
  }

  const activeTasks = sortTasksByDeadlineAndPriority(
    tasks.filter((t) => t.status !== 'completed'),
    referenceNow,
  );

  const scheduledTaskBlocks: ScheduledTaskBlock[] = [];
  const unscheduled: UnscheduledTaskRisk[] = [];

  for (const task of activeTasks) {
    const duration = Math.max(5, Math.min(480, task.durationMinutes));
    let placed = false;

    for (let i = 0; i < freeIntervals.length; i++) {
      const interval = freeIntervals[i];
      if (interval.end - interval.start >= duration) {
        const startMinute = interval.start;
        const endMinute = startMinute + duration;
        const plannedEndDate = buildDateTimeFromDateAndMinutes(targetDate, endMinute);
        const riskInfo = evaluateTaskRisk(task, plannedEndDate, referenceNow);

        scheduledTaskBlocks.push({
          kind: 'task',
          task,
          startMinute,
          endMinute,
          startTime: formatMinutesToTime(startMinute),
          endTime: formatMinutesToTime(endMinute),
          risk: riskInfo.risk,
          slackMinutes: riskInfo.slackMinutes,
          riskReason: riskInfo.reason,
        });

        // Advance interval start with optional break buffer
        const nextStart = endMinute + breakMin;
        if (nextStart < interval.end) {
          interval.start = nextStart;
        } else {
          freeIntervals.splice(i, 1);
        }
        placed = true;
        break;
      }
    }

    if (!placed) {
      const evalNoSlot = evaluateTaskRisk(task, null, referenceNow);
      unscheduled.push({
        task,
        risk: evalNoSlot.risk === 'safe' ? 'tight' : evalNoSlot.risk,
        reason:
          evalNoSlot.risk === 'overdue'
            ? evalNoSlot.reason
            : `${formatDurationUz(duration)} bo‘sh oyna topilmadi — ertangi rejaga ko‘chirish tavsiya etiladi`,
      });
    }
  }

  const blocks: TimelineBlock[] = [...busyBlocks, ...scheduledTaskBlocks].sort(
    (a, b) => a.startMinute - b.startMinute,
  );

  const totalWorkMinutes = workEndMin - workStartMin;
  const busyMinutes = mergeBusyIntervals(
    dayBusySlots.map((b) => ({ start: b.startMinute, end: b.endMinute })),
  ).reduce((sum, iv) => sum + (iv.end - iv.start), 0);

  const scheduledTaskMinutes = scheduledTaskBlocks.reduce(
    (sum, b) => sum + (b.endMinute - b.startMinute),
    0,
  );

  const freeMinutes = Math.max(0, totalWorkMinutes - busyMinutes - scheduledTaskMinutes);
  const atRiskCount =
    scheduledTaskBlocks.filter((b) => b.risk === 'at_risk').length +
    unscheduled.filter((u) => u.risk === 'at_risk').length;
  const overdueCount =
    scheduledTaskBlocks.filter((b) => b.risk === 'overdue').length +
    unscheduled.filter((u) => u.risk === 'overdue').length;

  return {
    date: targetDate,
    blocks,
    unscheduled,
    totalWorkMinutes,
    busyMinutes,
    scheduledTaskMinutes,
    freeMinutes,
    atRiskCount,
    overdueCount,
  };
}

export function computeStatistics(
  tasks: Task[],
  schedule: DailyScheduleResult,
  referenceNow: Date = new Date(),
): PlannerStatistics {
  const byPriority: PlannerStatistics['byPriority'] = {
    critical: { total: 0, completed: 0 },
    high: { total: 0, completed: 0 },
    medium: { total: 0, completed: 0 },
    low: { total: 0, completed: 0 },
  };

  let completedTasks = 0;
  let pendingTasks = 0;
  let inProgressTasks = 0;
  let overdueTasks = 0;
  let totalEstimatedMinutes = 0;
  let completedMinutes = 0;

  for (const task of tasks) {
    byPriority[task.priority].total += 1;
    totalEstimatedMinutes += task.durationMinutes;

    if (task.status === 'completed') {
      completedTasks += 1;
      completedMinutes += task.durationMinutes;
      byPriority[task.priority].completed += 1;
    } else {
      if (task.status === 'in_progress') inProgressTasks += 1;
      else pendingTasks += 1;

      const deadlineMs = new Date(task.deadline).getTime();
      if (Number.isFinite(deadlineMs) && deadlineMs < referenceNow.getTime()) {
        overdueTasks += 1;
      }
    }
  }

  const totalTasks = tasks.length;
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return {
    totalTasks,
    completedTasks,
    pendingTasks,
    inProgressTasks,
    overdueTasks,
    atRiskTasks: schedule.atRiskCount,
    completionRate,
    totalEstimatedMinutes,
    completedMinutes,
    byPriority,
  };
}

export function generateNotifications(
  tasks: Task[],
  schedule: DailyScheduleResult,
  referenceNow: Date = new Date(),
): PlannerNotification[] {
  const notifications: PlannerNotification[] = [];
  const nowIso = referenceNow.toISOString();

  for (const block of schedule.blocks) {
    if (block.kind !== 'task') continue;
    if (block.risk === 'overdue') {
      notifications.push({
        id: `overdue-${block.task.id}`,
        severity: 'critical',
        title: `Muddati o‘tgan: ${block.task.title}`,
        message: `${block.riskReason}. Darhol bajarish uchun ${block.startTime} ga qo‘yildi.`,
        taskId: block.task.id,
        timestamp: nowIso,
      });
    } else if (block.risk === 'at_risk') {
      notifications.push({
        id: `risk-${block.task.id}`,
        severity: 'critical',
        title: `Kechikish xavfi: ${block.task.title}`,
        message: `${block.riskReason}. Band vaqtlarni qisqartirish yoki ustuvorlikni oshirish tavsiya etiladi.`,
        taskId: block.task.id,
        timestamp: nowIso,
      });
    } else if (block.risk === 'tight') {
      notifications.push({
        id: `tight-${block.task.id}`,
        severity: 'warning',
        title: `Tig‘iz muddat: ${block.task.title}`,
        message: `${block.startTime}–${block.endTime} oralig‘ida rejalashtirildi. ${block.riskReason}.`,
        taskId: block.task.id,
        timestamp: nowIso,
      });
    }
  }

  for (const item of schedule.unscheduled) {
    notifications.push({
      id: `overflow-${item.task.id}`,
      severity: item.risk === 'overdue' || item.risk === 'at_risk' ? 'critical' : 'warning',
      title: `Rejaga sig‘madi: ${item.task.title}`,
      message: item.reason,
      taskId: item.task.id,
      timestamp: nowIso,
    });
  }

  if (notifications.length === 0 && tasks.some((t) => t.status !== 'completed')) {
    notifications.push({
      id: 'all-clear',
      severity: 'info',
      title: 'Kunlik reja muvozanatli',
      message: 'Barcha faol vazifalar belgilangan muddatlar ichida xavfsiz joylashtirildi.',
      timestamp: nowIso,
    });
  }

  return notifications;
}
