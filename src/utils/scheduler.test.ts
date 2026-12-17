import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeStatistics,
  formatMinutesToTime,
  generateDailySchedule,
  generateNotifications,
  parseTimeToMinutes,
  sortTasksByDeadlineAndPriority,
} from './scheduler';
import type { BusySlot, PlannerPreferences, Task } from '../types/planner';

const refNow = new Date('2026-12-17T08:30:00');
const prefs: PlannerPreferences = {
  workStart: '09:00',
  workEnd: '18:00',
  breakMinutes: 15,
};

function makeTask(overrides: Partial<Task> & { id: string; title: string }): Task {
  return {
    ownerId: 'demo',
    deadline: '2026-12-17T18:00:00',
    durationMinutes: 60,
    priority: 'medium',
    status: 'pending',
    category: 'Ish',
    ...overrides,
  };
}

test('parseTimeToMinutes and formatMinutesToTime round-trip cleanly', () => {
  assert.equal(parseTimeToMinutes('09:30'), 570);
  assert.equal(formatMinutesToTime(570), '09:30');
  assert.equal(formatMinutesToTime(1095), '18:15');
});

test('sortTasksByDeadlineAndPriority ranks overdue and critical tasks first, completed last', () => {
  const tasks: Task[] = [
    makeTask({ id: '1', title: 'Low later', deadline: '2026-12-18T18:00:00', priority: 'low' }),
    makeTask({ id: '2', title: 'Completed', deadline: '2026-12-17T10:00:00', priority: 'critical', status: 'completed' }),
    makeTask({ id: '3', title: 'Overdue', deadline: '2026-12-17T07:00:00', priority: 'medium' }),
    makeTask({ id: '4', title: 'Critical today', deadline: '2026-12-17T12:00:00', priority: 'critical' }),
  ];

  const sorted = sortTasksByDeadlineAndPriority(tasks, refNow);
  assert.deepEqual(
    sorted.map((t) => t.id),
    ['3', '4', '1', '2'],
  );
});

test('generateDailySchedule places tasks around busy slots with break buffer and detects delay risk', () => {
  const busySlots: BusySlot[] = [
    {
      id: 'b1',
      ownerId: 'demo',
      title: 'Jamoa uchrashuvi',
      date: '2026-12-17',
      startTime: '10:00',
      endTime: '12:00',
      recurringDaily: false,
    },
  ];

  const tasks: Task[] = [
    makeTask({
      id: 't1',
      title: 'Tezkor hisobot',
      deadline: '2026-12-17T10:30:00',
      durationMinutes: 60,
      priority: 'critical',
    }),
    makeTask({
      id: 't2',
      title: 'Taqdimot tayyorlash',
      deadline: '2026-12-17T12:30:00', // Busy until 12:00 + 90m task finishes at 13:30 -> at_risk!
      durationMinutes: 90,
      priority: 'high',
    }),
  ];

  const schedule = generateDailySchedule(tasks, busySlots, prefs, '2026-12-17', refNow, 'full_day');

  const taskBlocks = schedule.blocks.filter((b) => b.kind === 'task');
  assert.equal(taskBlocks.length, 2);

  // First task fits 09:00 - 10:00 (safe or tight before 10:30 deadline)
  assert.equal(taskBlocks[0].startTime, '09:00');
  assert.equal(taskBlocks[0].endTime, '10:00');
  assert.equal(taskBlocks[0].risk, 'tight');

  // Second task skips 10:00-12:00 busy slot and runs 12:00 - 13:30, missing 12:30 deadline -> at_risk
  assert.equal(taskBlocks[1].startTime, '12:00');
  assert.equal(taskBlocks[1].endTime, '13:30');
  assert.equal(taskBlocks[1].risk, 'at_risk');
  assert.equal(schedule.atRiskCount, 1);
});

test('generateDailySchedule handles overflow tasks that exceed day capacity', () => {
  const tasks: Task[] = [
    makeTask({ id: 't1', title: 'Katta modul 1', durationMinutes: 300, priority: 'high' }),
    makeTask({ id: 't2', title: 'Katta modul 2', durationMinutes: 300, priority: 'medium' }),
  ];

  const schedule = generateDailySchedule(tasks, [], prefs, '2026-12-17', refNow, 'full_day');
  assert.equal(schedule.blocks.filter((b) => b.kind === 'task').length, 1);
  assert.equal(schedule.unscheduled.length, 1);
  assert.equal(schedule.unscheduled[0].task.id, 't2');
});

test('computeStatistics and generateNotifications return accurate counts and alerts', () => {
  const tasks: Task[] = [
    makeTask({ id: 't1', title: 'Done', status: 'completed', priority: 'high', durationMinutes: 45 }),
    makeTask({ id: 't2', title: 'Late', status: 'pending', priority: 'critical', deadline: '2026-12-17T06:00:00', durationMinutes: 60 }),
  ];

  const schedule = generateDailySchedule(tasks, [], prefs, '2026-12-17', refNow, 'full_day');
  const stats = computeStatistics(tasks, schedule, refNow);
  assert.equal(stats.totalTasks, 2);
  assert.equal(stats.completedTasks, 1);
  assert.equal(stats.overdueTasks, 1);
  assert.equal(stats.completionRate, 50);

  const notifs = generateNotifications(tasks, schedule, refNow);
  assert.equal(notifs.length, 1);
  assert.equal(notifs[0].severity, 'critical');
});
