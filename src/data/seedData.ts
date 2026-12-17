import type { BusySlot, PlannerPreferences, Task } from '../types/planner';
import { addDaysToDateStr, formatLocalDate } from '../utils/scheduler';

export function getDefaultPlanningDate(referenceNow: Date = new Date()): string {
  const today = formatLocalDate(referenceNow);
  // If local clock is late evening (>= 19:00), default planning view to tomorrow
  // while still keeping today selectable.
  if (referenceNow.getHours() >= 19) {
    return addDaysToDateStr(today, 1);
  }
  return today;
}

export const DEFAULT_PREFERENCES: PlannerPreferences = {
  workStart: '09:00',
  workEnd: '18:00',
  breakMinutes: 15,
};

export function createSeedTasks(ownerId: string, referenceDate: string): Task[] {
  const nextDay = addDaysToDateStr(referenceDate, 1);
  const nowIso = new Date().toISOString();

  return [
    {
      id: 'seed-task-1',
      ownerId,
      title: 'Backend API spetsifikatsiyasini yakunlash',
      description: 'Vazifalar va rejalashtirish endpointlari uchun Swagger hujjatini tekshirish.',
      deadline: `${referenceDate}T11:30`,
      durationMinutes: 75,
      priority: 'critical',
      status: 'in_progress',
      category: 'Loyiha',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'seed-task-2',
      ownerId,
      title: 'Mijozlar taqdimoti uchun slaydlar tayyorlash',
      description: 'Haftalik natijalar va kechikish xavfi ko‘rsatkichlarini qo‘shish.',
      deadline: `${referenceDate}T15:00`,
      durationMinutes: 90,
      priority: 'high',
      status: 'pending',
      category: 'Ish',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'seed-task-3',
      ownerId,
      title: 'Ma’lumotlar bazasi migratsiyasini test qilish',
      description: 'Indekslar va zaxira nusxa skriptini tekshiruvdan o‘tkazish.',
      deadline: `${referenceDate}T17:30`,
      durationMinutes: 60,
      priority: 'high',
      status: 'pending',
      category: 'Loyiha',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'seed-task-4',
      ownerId,
      title: 'Haftalik o‘quv konspektini ko‘rib chiqish',
      description: 'Algoritmlar va ustuvorlik navbatlari mavzusi bo‘yicha qaydlar.',
      deadline: `${nextDay}T14:00`,
      durationMinutes: 45,
      priority: 'medium',
      status: 'pending',
      category: 'O‘qish',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'seed-task-5',
      ownerId,
      title: 'Dizayn jamoasi bilan UI animatsiyalarini tekshirish',
      description: 'Silliq o‘tishlar va mobil ko‘rinish bo‘yicha fikr almashish.',
      deadline: `${nextDay}T18:00`,
      durationMinutes: 45,
      priority: 'low',
      status: 'pending',
      category: 'Uchrashuv',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'seed-task-6',
      ownerId,
      title: 'Ertalabki sprint rejasini tasdiqlash',
      description: 'Joriy haftadagi ustuvor vazifalarni belgilash.',
      deadline: `${referenceDate}T09:45`,
      durationMinutes: 30,
      priority: 'high',
      status: 'completed',
      category: 'Ish',
      completedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

export function createSeedBusySlots(ownerId: string, referenceDate: string): BusySlot[] {
  const nowIso = new Date().toISOString();
  return [
    {
      id: 'seed-busy-1',
      ownerId,
      title: 'Jamoa bilan kundalik uchrashuv',
      date: referenceDate,
      startTime: '10:30',
      endTime: '11:30',
      recurringDaily: true,
      createdAt: nowIso,
    },
    {
      id: 'seed-busy-2',
      ownerId,
      title: 'Tushlik tanaffusi',
      date: referenceDate,
      startTime: '13:00',
      endTime: '14:00',
      recurringDaily: true,
      createdAt: nowIso,
    },
  ];
}
