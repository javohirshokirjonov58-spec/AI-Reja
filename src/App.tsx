import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { BusySlotsView } from './components/BusySlotsView';
import { DailyScheduleView } from './components/DailyScheduleView';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { StatisticsView } from './components/StatisticsView';
import { TaskModal } from './components/TaskModal';
import { TasksView } from './components/TasksView';
import { TopBar, type NavTab } from './components/TopBar';
import { WorkspaceToolbar } from './components/WorkspaceToolbar';
import { DEFAULT_PREFERENCES, getDefaultPlanningDate } from './data/seedData';
import { auth, logOut, signInWithGoogle } from './lib/firebase';
import {
  createBusySlotInFirestore,
  createTaskInFirestore,
  deleteBusySlotInFirestore,
  deleteTaskInFirestore,
  loadFirestoreWorkspace,
  loadLocalWorkspace,
  makeSafeId,
  saveLocalWorkspace,
  savePreferencesInFirestore,
  syncUserProfile,
  updateTaskFieldsInFirestore,
  updateTaskStatusInFirestore,
} from './services/storageService';
import type {
  AIScheduleInsight,
  BusySlot,
  DelayRiskLevel,
  PlannerPreferences,
  Priority,
  ScheduleStartMode,
  Task,
} from './types/planner';
import {
  computeStatistics,
  generateDailySchedule,
  generateNotifications,
} from './utils/scheduler';

export default function App() {
  const defaultDate = useMemo(() => getDefaultPlanningDate(), []);

  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [syncLoading, setSyncLoading] = useState(false);

  const [tasks, setTasks] = useState<Task[]>(() => loadLocalWorkspace(defaultDate).tasks);
  const [busySlots, setBusySlots] = useState<BusySlot[]>(
    () => loadLocalWorkspace(defaultDate).busySlots,
  );
  const [preferences, setPreferences] = useState<PlannerPreferences>(
    () => loadLocalWorkspace(defaultDate).preferences || DEFAULT_PREFERENCES,
  );

  const [activeTab, setActiveTab] = useState<NavTab>('schedule');
  const [selectedDate, setSelectedDate] = useState<string>(defaultDate);
  const [startMode, setStartMode] = useState<ScheduleStartMode>('full_day');
  const [nowTick, setNowTick] = useState<Date>(() => new Date());
  const [isRegenerating, setIsRegenerating] = useState(false);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [dismissedNotifs, setDismissedNotifs] = useState<Set<string>>(() => new Set());

  const [bannerMessage, setBannerMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const showBanner = useCallback((type: 'success' | 'error', text: string) => {
    setBannerMessage({ type, text });
  }, []);

  useEffect(() => {
    if (!bannerMessage) return;
    const timer = setTimeout(() => setBannerMessage(null), 4000);
    return () => clearTimeout(timer);
  }, [bannerMessage]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        setSyncLoading(true);
        try {
          await syncUserProfile(
            nextUser.uid,
            nextUser.displayName ?? '',
            nextUser.email ?? '',
          );
          const remote = await loadFirestoreWorkspace(nextUser.uid, defaultDate);
          setTasks(remote.tasks);
          setBusySlots(remote.busySlots);
          setPreferences(remote.preferences);
        } catch (err) {
          showBanner(
            'error',
            err instanceof Error ? err.message : 'Bulut bilan sinxronlashda xatolik.',
          );
        } finally {
          setSyncLoading(false);
        }
      } else {
        const local = loadLocalWorkspace(defaultDate);
        setTasks(local.tasks);
        setBusySlots(local.busySlots);
        setPreferences(local.preferences);
      }
    });
    return unsubscribe;
  }, [defaultDate, showBanner]);

  // Persist local mode whenever tasks/busySlots/preferences change while signed out
  useEffect(() => {
    if (!user) {
      saveLocalWorkspace(tasks, busySlots, preferences);
    }
  }, [user, tasks, busySlots, preferences]);

  const schedule = useMemo(
    () =>
      generateDailySchedule(
        tasks,
        busySlots,
        preferences,
        selectedDate,
        nowTick,
        startMode,
      ),
    [tasks, busySlots, preferences, selectedDate, nowTick, startMode],
  );

  const stats = useMemo(
    () => computeStatistics(tasks, schedule, nowTick),
    [tasks, schedule, nowTick],
  );

  const notifications = useMemo(
    () => generateNotifications(tasks, schedule, nowTick),
    [tasks, schedule, nowTick],
  );

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !dismissedNotifs.has(n.id)).length,
    [notifications, dismissedNotifs],
  );

  const riskByTaskId = useMemo(() => {
    const map = new Map<string, { risk: DelayRiskLevel; reason: string }>();
    for (const block of schedule.blocks) {
      if (block.kind === 'task') {
        map.set(block.task.id, { risk: block.risk, reason: block.riskReason });
      }
    }
    for (const item of schedule.unscheduled) {
      map.set(item.task.id, { risk: item.risk, reason: item.reason });
    }
    return map;
  }, [schedule]);

  const handleRegenerate = () => {
    setIsRegenerating(true);
    setNowTick(new Date());
    setTimeout(() => {
      setIsRegenerating(false);
      showBanner('success', 'Kunlik reja muddat va ustuvorliklar asosida qayta tuzildi.');
    }, 280);
  };

  const handleSignIn = async () => {
    setAuthBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      showBanner(
        'error',
        err instanceof Error ? err.message : 'Google orqali kirishda xatolik yuz berdi.',
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await logOut();
    } catch (err) {
      showBanner(
        'error',
        err instanceof Error ? err.message : 'Chiqishda xatolik yuz berdi.',
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveTask = async (payload: {
    title: string;
    description: string;
    deadline: string;
    durationMinutes: number;
    priority: Priority;
    category: string;
  }) => {
    if (editingTask) {
      const updated: Task = {
        ...editingTask,
        ...payload,
        updatedAt: new Date().toISOString(),
      };
      setTasks((prev) => prev.map((t) => (t.id === editingTask.id ? updated : t)));
      if (user) {
        try {
          await updateTaskFieldsInFirestore(user.uid, editingTask.id, payload);
        } catch (err) {
          showBanner('error', err instanceof Error ? err.message : 'Vazifani saqlab bo‘lmadi.');
        }
      }
      setEditingTask(null);
      showBanner('success', 'Vazifa yangilandi va reja qayta hisoblandi.');
      return;
    }

    const newTask: Task = {
      id: makeSafeId('task'),
      ownerId: user?.uid ?? 'local',
      title: payload.title,
      description: payload.description,
      deadline: payload.deadline,
      durationMinutes: payload.durationMinutes,
      priority: payload.priority,
      status: 'pending',
      category: payload.category,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setTasks((prev) => [newTask, ...prev]);
    if (user) {
      try {
        await createTaskInFirestore(user.uid, newTask);
      } catch (err) {
        showBanner('error', err instanceof Error ? err.message : 'Vazifani saqlab bo‘lmadi.');
      }
    }
    showBanner('success', 'Yangi vazifa qo‘shildi va kunlik rejaga joylashtirildi.');
  };

  const handleCompleteTask = async (taskId: string) => {
    const completedAt = new Date().toISOString();
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId ? { ...t, status: 'completed', completedAt, updatedAt: completedAt } : t,
      ),
    );
    if (user) {
      try {
        await updateTaskStatusInFirestore(user.uid, taskId, 'completed', completedAt);
      } catch (err) {
        showBanner('error', err instanceof Error ? err.message : 'Holatni saqlab bo‘lmadi.');
      }
    }
    showBanner('success', 'Vazifa bajarilgan deb belgilandi.');
  };

  const handleStartTask = async (taskId: string) => {
    const updatedAt = new Date().toISOString();
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: 'in_progress', updatedAt } : t)),
    );
    if (user) {
      try {
        await updateTaskStatusInFirestore(user.uid, taskId, 'in_progress');
      } catch (err) {
        showBanner('error', err instanceof Error ? err.message : 'Holatni yangilab bo‘lmadi.');
      }
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    if (user) {
      try {
        await deleteTaskInFirestore(user.uid, taskId);
      } catch (err) {
        showBanner('error', err instanceof Error ? err.message : 'Vazifani o‘chirib bo‘lmadi.');
      }
    }
  };

  const handleAddBusySlot = async (slotData: Omit<BusySlot, 'id' | 'ownerId'>) => {
    const newSlot: BusySlot = {
      id: makeSafeId('busy'),
      ownerId: user?.uid ?? 'local',
      ...slotData,
      createdAt: new Date().toISOString(),
    };
    setBusySlots((prev) => [...prev, newSlot]);
    if (user) {
      try {
        await createBusySlotInFirestore(user.uid, newSlot);
      } catch (err) {
        showBanner('error', err instanceof Error ? err.message : 'Band vaqtni saqlab bo‘lmadi.');
      }
    }
    showBanner('success', 'Band vaqt qo‘shildi va kunlik reja yangilandi.');
  };

  const handleDeleteBusySlot = async (slotId: string) => {
    setBusySlots((prev) => prev.filter((b) => b.id !== slotId));
    if (user) {
      try {
        await deleteBusySlotInFirestore(user.uid, slotId);
      } catch (err) {
        showBanner('error', err instanceof Error ? err.message : 'Band vaqtni o‘chirib bo‘lmadi.');
      }
    }
  };

  const handleSavePreferences = async (nextPrefs: PlannerPreferences) => {
    setPreferences(nextPrefs);
    if (user) {
      try {
        await savePreferencesInFirestore(user.uid, nextPrefs);
      } catch (err) {
        showBanner('error', err instanceof Error ? err.message : 'Sozlamalarni saqlab bo‘lmadi.');
      }
    }
  };

  const handleParseTaskWithAI = async (text: string) => {
    const response = await fetch('/api/ai/parse-task', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        referenceDate: selectedDate,
        nowIso: new Date().toISOString(),
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data?.error || 'AI tahlili amalga oshmadi.');
    }
    const parsed = data.task as {
      title: string;
      description?: string;
      deadline: string;
      durationMinutes: number;
      priority: Priority;
      category: string;
    };

    await handleSaveTask({
      title: parsed.title,
      description: parsed.description ?? '',
      deadline: parsed.deadline,
      durationMinutes: Math.max(5, Math.min(480, Number(parsed.durationMinutes) || 30)),
      priority: parsed.priority || 'medium',
      category: parsed.category || 'Ish',
    });
  };

  const handleGetAIInsight = async (): Promise<AIScheduleInsight | null> => {
    const response = await fetch('/api/ai/schedule-insight', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        date: schedule.date,
        blocks: schedule.blocks,
        unscheduled: schedule.unscheduled,
        busyMinutes: schedule.busyMinutes,
        freeMinutes: schedule.freeMinutes,
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data?.error || 'AI tavsiyasini olishda xatolik.');
    }
    return data.insight as AIScheduleInsight;
  };

  return (
    <MotionConfig reducedMotion="user">
      <div id="top" className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
        <TopBar
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onNewTask={() => {
            setEditingTask(null);
            setTaskModalOpen(true);
          }}
        />

        <WorkspaceToolbar
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
          startMode={startMode}
          onStartModeChange={setStartMode}
          onRegenerate={handleRegenerate}
          isRegenerating={isRegenerating}
          unreadNotificationsCount={unreadNotificationsCount}
          onOpenNotifications={() => setNotificationsOpen(true)}
          user={user}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          authBusy={authBusy}
        />

        <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
          <AnimatePresence>
            {bannerMessage && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
                role={bannerMessage.type === 'error' ? 'alert' : 'status'}
                className={`px-4 py-3 rounded-xl border flex items-center justify-between gap-3 text-xs font-medium ${
                  bannerMessage.type === 'error'
                    ? 'bg-red-50 border-red-200 text-[#DC2626]'
                    : 'bg-emerald-50 border-emerald-200 text-[#16A34A]'
                }`}
              >
                <div className="flex items-center gap-2">
                  {bannerMessage.type === 'error' ? (
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{bannerMessage.text}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setBannerMessage(null)}
                  aria-label="Xabarni yopish"
                  className="p-1 rounded hover:bg-black/5"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {syncLoading ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-4">
              <div className="h-5 w-48 bg-slate-100 rounded animate-pulse" />
              <div className="h-14 w-full bg-slate-100 rounded animate-pulse" />
              <div className="h-14 w-full bg-slate-100 rounded animate-pulse" />
              <div className="h-14 w-full bg-slate-100 rounded animate-pulse" />
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              >
                {activeTab === 'schedule' && (
                  <DailyScheduleView
                    schedule={schedule}
                    onCompleteTask={handleCompleteTask}
                    onEditTask={(task) => {
                      setEditingTask(task);
                      setTaskModalOpen(true);
                    }}
                    onNewTask={() => {
                      setEditingTask(null);
                      setTaskModalOpen(true);
                    }}
                    onGoToBusySlots={() => setActiveTab('busy')}
                    onParseTaskWithAI={handleParseTaskWithAI}
                    onGetAIInsight={handleGetAIInsight}
                  />
                )}

                {activeTab === 'tasks' && (
                  <TasksView
                    tasks={tasks}
                    riskByTaskId={riskByTaskId}
                    onCompleteTask={handleCompleteTask}
                    onStartTask={handleStartTask}
                    onEditTask={(task) => {
                      setEditingTask(task);
                      setTaskModalOpen(true);
                    }}
                    onDeleteTask={handleDeleteTask}
                    onNewTask={() => {
                      setEditingTask(null);
                      setTaskModalOpen(true);
                    }}
                  />
                )}

                {activeTab === 'busy' && (
                  <BusySlotsView
                    selectedDate={selectedDate}
                    busySlots={busySlots}
                    preferences={preferences}
                    schedule={schedule}
                    onAddBusySlot={handleAddBusySlot}
                    onDeleteBusySlot={handleDeleteBusySlot}
                    onSavePreferences={handleSavePreferences}
                  />
                )}

                {activeTab === 'stats' && <StatisticsView stats={stats} />}
              </motion.div>
            </AnimatePresence>
          )}
        </main>

        <footer className="border-t border-slate-200 bg-white mt-auto">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
            <span>VaqtReja · Shaxsiy vaqt va vazifalarni rejalashtirish</span>
            <span>
              {user
                ? `Bulut sinxronizatsiyasi yoqilgan (${user.email})`
                : 'Mahalliy saqlash rejimi · Google orqali sinxronlash mumkin'}
            </span>
          </div>
        </footer>

        <TaskModal
          isOpen={taskModalOpen}
          editingTask={editingTask}
          defaultDate={selectedDate}
          onClose={() => {
            setTaskModalOpen(false);
            setEditingTask(null);
          }}
          onSave={handleSaveTask}
        />

        <NotificationsDrawer
          isOpen={notificationsOpen}
          notifications={notifications}
          dismissedIds={dismissedNotifs}
          onDismiss={(id) => setDismissedNotifs((prev) => new Set(prev).add(id))}
          onResetDismissed={() => setDismissedNotifs(new Set())}
          onClose={() => setNotificationsOpen(false)}
        />
      </div>
    </MotionConfig>
  );
}
