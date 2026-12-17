import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { BusySlot, PlannerPreferences, Task } from '../types/planner';
import { createSeedBusySlots, createSeedTasks, DEFAULT_PREFERENCES } from '../data/seedData';

const LOCAL_TASKS_KEY = 'vaqtreja_tasks_v1';
const LOCAL_BUSY_KEY = 'vaqtreja_busy_v1';
const LOCAL_PREFS_KEY = 'vaqtreja_prefs_v1';

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function loadLocalWorkspace(referenceDate: string): {
  tasks: Task[];
  busySlots: BusySlot[];
  preferences: PlannerPreferences;
} {
  try {
    const rawTasks = localStorage.getItem(LOCAL_TASKS_KEY);
    const rawBusy = localStorage.getItem(LOCAL_BUSY_KEY);
    const rawPrefs = localStorage.getItem(LOCAL_PREFS_KEY);

    if (!rawTasks) {
      const seedTasks = createSeedTasks('local', referenceDate);
      const seedBusy = createSeedBusySlots('local', referenceDate);
      saveLocalWorkspace(seedTasks, seedBusy, DEFAULT_PREFERENCES);
      return { tasks: seedTasks, busySlots: seedBusy, preferences: DEFAULT_PREFERENCES };
    }

    const tasks = JSON.parse(rawTasks) as Task[];
    const busySlots = rawBusy ? (JSON.parse(rawBusy) as BusySlot[]) : createSeedBusySlots('local', referenceDate);
    const preferences = rawPrefs ? (JSON.parse(rawPrefs) as PlannerPreferences) : DEFAULT_PREFERENCES;

    return { tasks, busySlots, preferences };
  } catch {
    return {
      tasks: createSeedTasks('local', referenceDate),
      busySlots: createSeedBusySlots('local', referenceDate),
      preferences: DEFAULT_PREFERENCES,
    };
  }
}

export function saveLocalWorkspace(
  tasks: Task[],
  busySlots: BusySlot[],
  preferences: PlannerPreferences,
): void {
  try {
    localStorage.setItem(LOCAL_TASKS_KEY, JSON.stringify(tasks));
    localStorage.setItem(LOCAL_BUSY_KEY, JSON.stringify(busySlots));
    localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(preferences));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export async function syncUserProfile(uid: string, displayName: string, email: string): Promise<void> {
  const path = `users/${uid}/private/info`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'private', 'info'),
      {
        ownerId: uid,
        displayName: displayName.slice(0, 100),
        email: email.slice(0, 160),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadFirestoreWorkspace(
  uid: string,
  referenceDate: string,
): Promise<{
  tasks: Task[];
  busySlots: BusySlot[];
  preferences: PlannerPreferences;
}> {
  const tasksPath = `users/${uid}/tasks`;
  const busyPath = `users/${uid}/busySlots`;
  const prefsPath = `users/${uid}/settings/preferences`;

  let tasks: Task[] = [];
  let busySlots: BusySlot[] = [];
  let preferences: PlannerPreferences = DEFAULT_PREFERENCES;

  try {
    const tQuery = query(collection(db, 'users', uid, 'tasks'), where('ownerId', '==', uid), limit(100));
    const tSnap = await getDocs(tQuery);
    tasks = tSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        title: String(data.title ?? ''),
        description: data.description ? String(data.description) : undefined,
        deadline: String(data.deadline ?? ''),
        durationMinutes: Number(data.durationMinutes ?? 30),
        priority: (data.priority ?? 'medium') as Task['priority'],
        status: (data.status ?? 'pending') as Task['status'],
        category: String(data.category ?? 'Ish'),
        completedAt: data.completedAt ? String(data.completedAt) : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, tasksPath);
  }

  try {
    const bQuery = query(collection(db, 'users', uid, 'busySlots'), where('ownerId', '==', uid), limit(50));
    const bSnap = await getDocs(bQuery);
    busySlots = bSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        title: String(data.title ?? ''),
        date: String(data.date ?? referenceDate),
        startTime: String(data.startTime ?? '09:00'),
        endTime: String(data.endTime ?? '10:00'),
        recurringDaily: Boolean(data.recurringDaily),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, busyPath);
  }

  try {
    const pSnap = await getDoc(doc(db, 'users', uid, 'settings', 'preferences'));
    if (pSnap.exists()) {
      const data = pSnap.data();
      preferences = {
        workStart: String(data.workStart ?? DEFAULT_PREFERENCES.workStart),
        workEnd: String(data.workEnd ?? DEFAULT_PREFERENCES.workEnd),
        breakMinutes: Number(data.breakMinutes ?? DEFAULT_PREFERENCES.breakMinutes),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, prefsPath);
  }

  // If brand-new authenticated account has zero items, seed initial starter items once
  if (tasks.length === 0 && busySlots.length === 0) {
    const seedTasks = createSeedTasks(uid, referenceDate);
    const seedBusy = createSeedBusySlots(uid, referenceDate);
    try {
      const batch = writeBatch(db);
      for (const task of seedTasks) {
        batch.set(doc(db, 'users', uid, 'tasks', task.id), {
          ownerId: uid,
          title: task.title,
          description: task.description ?? '',
          deadline: task.deadline,
          durationMinutes: task.durationMinutes,
          priority: task.priority,
          status: task.status,
          category: task.category,
          ...(task.completedAt ? { completedAt: task.completedAt } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const slot of seedBusy) {
        batch.set(doc(db, 'users', uid, 'busySlots', slot.id), {
          ownerId: uid,
          title: slot.title,
          date: slot.date,
          startTime: slot.startTime,
          endTime: slot.endTime,
          recurringDaily: slot.recurringDaily,
          createdAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, 'users', uid, 'settings', 'preferences'), {
        ownerId: uid,
        workStart: DEFAULT_PREFERENCES.workStart,
        workEnd: DEFAULT_PREFERENCES.workEnd,
        breakMinutes: DEFAULT_PREFERENCES.breakMinutes,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      tasks = seedTasks;
      busySlots = seedBusy;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, tasksPath);
    }
  }

  return { tasks, busySlots, preferences };
}

export async function createTaskInFirestore(uid: string, task: Task): Promise<void> {
  const path = `users/${uid}/tasks/${task.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'tasks', task.id), {
      ownerId: uid,
      title: task.title.slice(0, 160),
      description: (task.description ?? '').slice(0, 600),
      deadline: task.deadline,
      durationMinutes: Math.round(task.durationMinutes),
      priority: task.priority,
      status: task.status,
      category: task.category.slice(0, 60),
      ...(task.completedAt ? { completedAt: task.completedAt } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTaskFieldsInFirestore(
  uid: string,
  taskId: string,
  fields: Partial<Pick<Task, 'title' | 'description' | 'deadline' | 'durationMinutes' | 'priority' | 'category'>>,
): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
      ...fields,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTaskStatusInFirestore(
  uid: string,
  taskId: string,
  status: Task['status'],
  completedAt?: string,
): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
      status,
      ...(completedAt ? { completedAt } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTaskInFirestore(uid: string, taskId: string): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createBusySlotInFirestore(uid: string, slot: BusySlot): Promise<void> {
  const path = `users/${uid}/busySlots/${slot.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'busySlots', slot.id), {
      ownerId: uid,
      title: slot.title.slice(0, 120),
      date: slot.date,
      startTime: slot.startTime,
      endTime: slot.endTime,
      recurringDaily: slot.recurringDaily,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteBusySlotInFirestore(uid: string, slotId: string): Promise<void> {
  const path = `users/${uid}/busySlots/${slotId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'busySlots', slotId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function savePreferencesInFirestore(uid: string, prefs: PlannerPreferences): Promise<void> {
  const path = `users/${uid}/settings/preferences`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'settings', 'preferences'),
      {
        ownerId: uid,
        workStart: prefs.workStart,
        workEnd: prefs.workEnd,
        breakMinutes: Math.round(prefs.breakMinutes),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
