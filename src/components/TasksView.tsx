import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertOctagon,
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { DelayRiskLevel, Priority, Task } from '../types/planner';
import {
  evaluateTaskRisk,
  PRIORITY_LABEL_UZ,
  PRIORITY_WEIGHT,
  RISK_LABEL_UZ,
  sortTasksByDeadlineAndPriority,
} from '../utils/scheduler';

interface TasksViewProps {
  tasks: Task[];
  riskByTaskId: Map<string, { risk: DelayRiskLevel; reason: string }>;
  onCompleteTask: (taskId: string) => void;
  onStartTask: (taskId: string) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (taskId: string) => void;
  onNewTask: () => void;
}

type StatusFilter = 'all' | 'active' | 'completed';
type SortMode = 'smart' | 'deadline' | 'priority';

export function TasksView({
  tasks,
  riskByTaskId,
  onCompleteTask,
  onStartTask,
  onEditTask,
  onDeleteTask,
  onNewTask,
}: TasksViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | Priority>('all');
  const [sortMode, setSortMode] = useState<SortMode>('smart');

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = tasks.filter((t) => {
      if (statusFilter === 'active' && t.status === 'completed') return false;
      if (statusFilter === 'completed' && t.status !== 'completed') return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (q && !t.title.toLowerCase().includes(q) && !t.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    if (sortMode === 'smart') {
      return sortTasksByDeadlineAndPriority(list);
    }
    if (sortMode === 'deadline') {
      return [...list].sort(
        (a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime(),
      );
    }
    return [...list].sort(
      (a, b) => PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority],
    );
  }, [tasks, search, statusFilter, priorityFilter, sortMode]);

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: 'Barchasi' },
                { id: 'active', label: 'Faol' },
                { id: 'completed', label: 'Bajarilgan' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <label className="text-xs text-slate-600 flex items-center gap-2">
            <span className="sr-only">Ustuvorlik bo‘yicha filtrlash</span>
            <select
              aria-label="Ustuvorlik bo‘yicha filtrlash"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'all' | Priority)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
            >
              <option value="all">Barcha ustuvorliklar</option>
              <option value="critical">Juda muhim</option>
              <option value="high">Yuqori</option>
              <option value="medium">O‘rta</option>
              <option value="low">Past</option>
            </select>
          </label>

          <label className="text-xs text-slate-600 flex items-center gap-2">
            <span className="sr-only">Saralash tartibi</span>
            <select
              aria-label="Saralash tartibi"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
            >
              <option value="smart">Saralash: Muddat + ustuvorlik</option>
              <option value="deadline">Saralash: Eng yaqin muddat</option>
              <option value="priority">Saralash: Eng yuqori ustuvorlik</option>
            </select>
          </label>
        </div>

        <div className="relative w-full lg:w-72">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Vazifalarni qidirish"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Vazifa yoki toifa qidirish..."
            className="w-full pl-9 pr-3.5 py-2 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
          />
        </div>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h1 className="font-display text-sm font-semibold text-slate-900">
            Vazifalar ro‘yxati ({filteredTasks.length})
          </h1>
          <span className="text-xs text-slate-500">
            Muddat va ustuvorlik bo‘yicha tartiblangan
          </span>
        </div>

        {filteredTasks.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <p className="text-sm font-medium text-slate-900">Mos vazifa topilmadi</p>
            <p className="text-xs text-slate-500 mt-1">
              Qidiruv so‘zini o‘zgartiring yoki yangi vazifa qo‘shing.
            </p>
            <button
              type="button"
              onClick={onNewTask}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Yangi vazifa</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            <AnimatePresence initial={false}>
              {filteredTasks.map((task) => {
                const isDone = task.status === 'completed';
                const riskEntry = riskByTaskId.get(task.id) ?? evaluateTaskRisk(task, null, new Date());
                const deadlineDisplay = task.deadline.replace('T', ' ').slice(0, 16);

                return (
                  <motion.div
                    key={task.id}
                    layout
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className={`px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3 transition-colors ${
                      isDone ? 'bg-slate-50/60' : 'hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <h2
                          className={`text-sm font-semibold ${
                            isDone ? 'line-through text-slate-400' : 'text-slate-900'
                          }`}
                        >
                          {task.title}
                        </h2>
                        {isDone ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#16A34A]">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Bajarilgan</span>
                          </span>
                        ) : riskEntry.risk === 'overdue' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#DC2626]">
                            <AlertOctagon className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{RISK_LABEL_UZ.overdue}</span>
                          </span>
                        ) : riskEntry.risk === 'at_risk' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#DC2626]">
                            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{RISK_LABEL_UZ.at_risk}</span>
                          </span>
                        ) : riskEntry.risk === 'tight' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#D97706]">
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{RISK_LABEL_UZ.tight}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#16A34A]">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{RISK_LABEL_UZ.safe}</span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                        <span>{task.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{task.durationMinutes} daq</span>
                        <span aria-hidden="true">·</span>
                        <span>{PRIORITY_LABEL_UZ[task.priority]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">Muddat: {deadlineDisplay}</span>
                        {task.status === 'in_progress' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#1D4ED8] font-medium">Jarayonda</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {!isDone && task.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => onStartTask(task.id)}
                          aria-label={`${task.title} vazifasini boshlash`}
                          className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                        >
                          Boshlash
                        </button>
                      )}
                      {!isDone && (
                        <button
                          type="button"
                          onClick={() => onCompleteTask(task.id)}
                          aria-label={`${task.title} vazifasini bajarildi deb belgilash`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#16A34A] bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Bajarildi</span>
                        </button>
                      )}
                      {!isDone && (
                        <button
                          type="button"
                          onClick={() => onEditTask(task)}
                          aria-label={`${task.title} vazifasini tahrirlash`}
                          className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteTask(task.id)}
                        aria-label={`${task.title} vazifasini o‘chirish`}
                        className="p-2 text-slate-400 hover:text-[#DC2626] hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </section>
    </div>
  );
}
