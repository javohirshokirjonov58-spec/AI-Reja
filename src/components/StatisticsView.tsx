import { motion } from 'framer-motion';
import type { PlannerStatistics, Priority } from '../types/planner';
import { formatDurationUz, PRIORITY_LABEL_UZ } from '../utils/scheduler';

interface StatisticsViewProps {
  stats: PlannerStatistics;
}

const PRIORITY_ORDER: Priority[] = ['critical', 'high', 'medium', 'low'];

export function StatisticsView({ stats }: StatisticsViewProps) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (stats.completionRate / 100) * circumference;

  return (
    <div className="space-y-6">
      <section aria-label="Umumiy statistika" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Jami vazifalar</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {stats.totalTasks} ta
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Umumiy yuklama: {formatDurationUz(stats.totalEstimatedMinutes)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Bajarilgan</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#16A34A]">
            {stats.completedTasks} ta
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Sarflangan: {formatDurationUz(stats.completedMinutes)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Kechikkan / Xavfli</p>
          <p
            className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${
              stats.overdueTasks + stats.atRiskTasks > 0 ? 'text-[#DC2626]' : 'text-slate-900'
            }`}
          >
            {stats.overdueTasks + stats.atRiskTasks} ta
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Muddati o‘tgan: {stats.overdueTasks} · Xavfli: {stats.atRiskTasks}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Samaradorlik darajasi</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#1D4ED8]">
            {stats.completionRate}%
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Jarayonda: {stats.inProgressTasks} · Kutilmoqda: {stats.pendingTasks}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h1 className="font-display text-base font-semibold text-slate-900">
              Bajarilish ko‘rsatkichi
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Vazifalarning bajarilgan va faol ulushi
            </p>
          </div>

          <div className="py-6 flex items-center justify-center">
            <div className="relative w-36 h-36 flex items-center justify-center">
              <svg className="w-36 h-36 -rotate-90" viewBox="0 0 128 128" aria-hidden="true">
                <circle
                  cx="64"
                  cy="64"
                  r={radius}
                  fill="none"
                  stroke="#F1F5F9"
                  strokeWidth="12"
                />
                <motion.circle
                  cx="64"
                  cy="64"
                  r={radius}
                  fill="none"
                  stroke="#1D4ED8"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  initial={{ strokeDashoffset: circumference }}
                  animate={{ strokeDashoffset: dashOffset }}
                  transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-2xl font-semibold tabular-nums text-slate-900">
                  {stats.completionRate}%
                </span>
                <span className="text-[11px] text-slate-500">bajarildi</span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>Bajarilgan: <strong className="font-mono tabular-nums text-slate-900">{stats.completedTasks}</strong></span>
            <span>Qolgan: <strong className="font-mono tabular-nums text-slate-900">{stats.totalTasks - stats.completedTasks}</strong></span>
          </div>
        </section>

        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Ustuvorlik bo‘yicha taqsimot
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Har bir darajadagi vazifalarning bajarilish holati
            </p>
          </div>

          <div className="space-y-4">
            {PRIORITY_ORDER.map((priority) => {
              const bucket = stats.byPriority[priority];
              const pct = bucket.total > 0 ? Math.round((bucket.completed / bucket.total) * 100) : 0;
              const barColor =
                priority === 'critical'
                  ? 'bg-[#DC2626]'
                  : priority === 'high'
                    ? 'bg-[#D97706]'
                    : priority === 'medium'
                      ? 'bg-[#1D4ED8]'
                      : 'bg-slate-500';

              return (
                <div key={priority} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800">{PRIORITY_LABEL_UZ[priority]}</span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {bucket.completed} / {bucket.total} bajarildi ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                      className={`h-full rounded-full ${barColor}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
