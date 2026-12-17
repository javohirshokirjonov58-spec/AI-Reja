import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Lock,
  Pencil,
  Plus,
  Sparkles,
} from 'lucide-react';
import type {
  AIScheduleInsight,
  DailyScheduleResult,
  DelayRiskLevel,
  Priority,
  Task,
} from '../types/planner';
import { formatDurationUz, PRIORITY_LABEL_UZ, RISK_LABEL_UZ } from '../utils/scheduler';

interface DailyScheduleViewProps {
  schedule: DailyScheduleResult;
  onCompleteTask: (taskId: string) => void;
  onEditTask: (task: Task) => void;
  onNewTask: () => void;
  onGoToBusySlots: () => void;
  onParseTaskWithAI: (text: string) => Promise<void>;
  onGetAIInsight: () => Promise<AIScheduleInsight | null>;
}

function RiskLabel({ risk }: { risk: DelayRiskLevel }) {
  if (risk === 'overdue') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#DC2626] whitespace-nowrap">
        <AlertOctagon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{RISK_LABEL_UZ[risk]}</span>
      </span>
    );
  }
  if (risk === 'at_risk') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#DC2626] whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{RISK_LABEL_UZ[risk]}</span>
      </span>
    );
  }
  if (risk === 'tight') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D97706] whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{RISK_LABEL_UZ[risk]}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#16A34A] whitespace-nowrap">
      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{RISK_LABEL_UZ[risk]}</span>
    </span>
  );
}

function formatDeadlineShort(deadline: string): string {
  const d = new Date(deadline);
  if (Number.isNaN(d.getTime())) return deadline;
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${day}.${month} ${hh}:${mm}`;
}

function priorityColorClass(priority: Priority): string {
  if (priority === 'critical') return 'text-[#DC2626] font-medium';
  if (priority === 'high') return 'text-[#D97706] font-medium';
  return 'text-slate-600';
}

export function DailyScheduleView({
  schedule,
  onCompleteTask,
  onEditTask,
  onNewTask,
  onGoToBusySlots,
  onParseTaskWithAI,
  onGetAIInsight,
}: DailyScheduleViewProps) {
  const [nlpText, setNlpText] = useState('');
  const [nlpLoading, setNlpLoading] = useState(false);
  const [nlpError, setNlpError] = useState('');
  const [nlpSuccess, setNlpSuccess] = useState('');

  const [insight, setInsight] = useState<AIScheduleInsight | null>(null);
  const [insightLoading, setInsightLoading] = useState(false);
  const [insightError, setInsightError] = useState('');

  const totalRiskCount = schedule.atRiskCount + schedule.overdueCount;

  const handleNlpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nlpText.trim();
    if (trimmed.length < 2) {
      setNlpError('Kamida 2 ta belgidan iborat vazifa matnini kiriting.');
      return;
    }
    setNlpLoading(true);
    setNlpError('');
    setNlpSuccess('');
    try {
      await onParseTaskWithAI(trimmed);
      setNlpText('');
      setNlpSuccess('Vazifa AI orqali tahlil qilindi va rejaga qo‘shildi.');
    } catch (err) {
      setNlpError(err instanceof Error ? err.message : 'AI tahlilida xatolik yuz berdi.');
    } finally {
      setNlpLoading(false);
    }
  };

  const handleFetchInsight = async () => {
    setInsightLoading(true);
    setInsightError('');
    try {
      const result = await onGetAIInsight();
      if (result) setInsight(result);
    } catch (err) {
      setInsightError(err instanceof Error ? err.message : 'AI tavsiyasini olishda xatolik.');
    } finally {
      setInsightLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 4-column KPI Strip */}
      <section aria-label="Kunlik ko‘rsatkichlar" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Rejalashtirilgan ish</p>
          <p className="mt-1.5 font-mono text-lg sm:text-2xl font-semibold tabular-nums text-slate-900">
            {formatDurationUz(schedule.scheduledTaskMinutes)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {schedule.blocks.filter((b) => b.kind === 'task').length} ta vazifa joylashtirildi
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Band vaqtlar</p>
          <p className="mt-1.5 font-mono text-lg sm:text-2xl font-semibold tabular-nums text-slate-900">
            {formatDurationUz(schedule.busyMinutes)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {schedule.blocks.filter((b) => b.kind === 'busy').length} ta band oraliq
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Bo‘sh zaxira vaqt</p>
          <p className="mt-1.5 font-mono text-lg sm:text-2xl font-semibold tabular-nums text-[#16A34A]">
            {formatDurationUz(schedule.freeMinutes)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Jami ish kuni: {formatDurationUz(schedule.totalWorkMinutes)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Kechikish xavfi</p>
          <p
            className={`mt-1.5 font-mono text-lg sm:text-2xl font-semibold tabular-nums ${
              totalRiskCount > 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
            }`}
          >
            {totalRiskCount} ta
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {totalRiskCount > 0 ? 'Muddatlarni ko‘rib chiqing' : 'Hamma vazifalar o‘z vaqtida'}
          </p>
        </div>
      </section>

      {/* Main 2-column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Daily Timeline */}
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-base font-semibold text-slate-900">
                Avtomatik kunlik reja
              </h1>
              <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                {schedule.date} · Ustuvorlik va muddat asosida tartiblangan
              </p>
            </div>
            <button
              type="button"
              onClick={onGoToBusySlots}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] transition-colors whitespace-nowrap"
            >
              <span>Band vaqtlarni sozlash</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {schedule.blocks.length === 0 ? (
              <div className="py-14 px-6 text-center">
                <CalendarClock className="w-9 h-9 text-slate-400 mx-auto mb-3" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Tanlangan kunga rejalashtiriladigan vazifalar yo‘q
                </h2>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  Yangi vazifa qo‘shing yoki band vaqtlarni kiriting — algoritm avtomatik tartiblab beradi.
                </p>
                <button
                  type="button"
                  onClick={onNewTask}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Birinchi vazifani qo‘shish</span>
                </button>
              </div>
            ) : (
              <AnimatePresence initial={false}>
                {schedule.blocks.map((block) => {
                  if (block.kind === 'busy') {
                    return (
                      <motion.div
                        key={`busy-${block.slot.id}-${block.startMinute}`}
                        layout
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        className="px-5 py-3.5 bg-slate-50/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="flex items-start sm:items-center gap-4 min-w-0">
                          <div className="font-mono text-xs tabular-nums text-slate-500 w-24 shrink-0">
                            {block.startTime} – {block.endTime}
                          </div>
                          <div className="min-w-0 flex items-center gap-2">
                            <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                            <span className="text-sm font-medium text-slate-700 truncate">
                              {block.slot.title}
                            </span>
                          </div>
                        </div>
                        <div className="text-xs text-slate-500 sm:text-right shrink-0">
                          Band vaqt · {formatDurationUz(block.endMinute - block.startMinute)}
                        </div>
                      </motion.div>
                    );
                  }

                  const { task } = block;
                  return (
                    <motion.div
                      key={`task-${task.id}`}
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: 16 }}
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      className="px-5 py-4 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-4 min-w-0">
                        <div className="font-mono text-xs font-medium tabular-nums text-slate-800 w-24 shrink-0 pt-0.5">
                          {block.startTime} – {block.endTime}
                        </div>

                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                            <h3 className="text-sm font-semibold text-slate-900">
                              {task.title}
                            </h3>
                            <RiskLabel risk={block.risk} />
                          </div>

                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                            <span>{task.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{task.durationMinutes} daq</span>
                            <span aria-hidden="true">·</span>
                            <span className={priorityColorClass(task.priority)}>
                              {PRIORITY_LABEL_UZ[task.priority]}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              Muddat: {formatDeadlineShort(task.deadline)}
                            </span>
                          </div>

                          {block.risk !== 'safe' && (
                            <p className="text-xs text-slate-600">{block.riskReason}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onEditTask(task)}
                          aria-label={`${task.title} vazifasini tahrirlash`}
                          className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onCompleteTask(task.id)}
                          aria-label={`${task.title} vazifasini bajarildi deb belgilash`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#16A34A] bg-emerald-50 hover:bg-emerald-100/80 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Bajarildi</span>
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            )}
          </div>

          {schedule.unscheduled.length > 0 && (
            <div className="border-t border-slate-200 bg-amber-50/50 p-5 space-y-3">
              <div className="flex items-center gap-2 text-[#D97706]">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <h2 className="text-xs font-semibold text-slate-900">
                  Bugungi rejaga sig‘magan vazifalar ({schedule.unscheduled.length})
                </h2>
              </div>
              <div className="space-y-2">
                {schedule.unscheduled.map((item) => (
                  <div
                    key={item.task.id}
                    className="p-3 bg-white border border-amber-200 rounded-lg flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900">{item.task.title}</p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {item.task.durationMinutes} daq · {item.reason}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onEditTask(item.task)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                    >
                      Muddatni o‘zgartirish
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Right Column: AI NLP Quick Add + AI Schedule Insight */}
        <aside className="lg:col-span-4 space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900">
                AI tezkor vazifa kiritish
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Vazifani oddiy matnda yozing — AI muddat, davomiylik va ustuvorlikni avtomatik ajratadi.
              </p>
            </div>

            <form onSubmit={handleNlpSubmit} className="space-y-3">
              <div>
                <label htmlFor="ai-nlp-input" className="sr-only">
                  Vazifa matni
                </label>
                <textarea
                  id="ai-nlp-input"
                  rows={3}
                  value={nlpText}
                  onChange={(e) => setNlpText(e.target.value)}
                  placeholder="Masalan: Ertaga soat 16:00 gacha 45 daqiqalik hisobot tayyorlash, juda muhim"
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 resize-none"
                />
              </div>

              {nlpError && (
                <p role="alert" className="text-xs text-[#DC2626] leading-relaxed">
                  {nlpError}
                </p>
              )}
              {nlpSuccess && (
                <p role="status" className="text-xs text-[#16A34A] leading-relaxed">
                  {nlpSuccess}
                </p>
              )}

              <button
                type="submit"
                disabled={nlpLoading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors disabled:opacity-60"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{nlpLoading ? 'AI tahlil qilmoqda...' : 'AI bilan tahlil va qo‘shish'}</span>
              </button>
            </form>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  AI reja tahlili
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Kechikish xavfini kamaytirish uchun shaxsiy tavsiyalar.
                </p>
              </div>
            </div>

            {insightError && (
              <p role="alert" className="text-xs text-[#DC2626] leading-relaxed">
                {insightError}
              </p>
            )}

            {insight ? (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-3 text-xs text-slate-700 leading-relaxed"
              >
                <p className="font-medium text-slate-900">{insight.summary}</p>
                <ul className="space-y-1.5 list-disc pl-4 text-slate-600">
                  {insight.recommendations.map((rec, idx) => (
                    <li key={idx}>{rec}</li>
                  ))}
                </ul>
                <p className="pt-2 border-t border-slate-100 text-slate-600">
                  <span className="font-medium text-slate-900">Fokus maslahati: </span>
                  {insight.focusTip}
                </p>
              </motion.div>
            ) : (
              <p className="text-xs text-slate-500">
                Bugungi kunlik rejangizni tahlil qilish uchun tugmani bosing.
              </p>
            )}

            <button
              type="button"
              onClick={handleFetchInsight}
              disabled={insightLoading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
              <span>{insightLoading ? 'Tahlil qilinmoqda...' : 'AI tavsiya olish'}</span>
            </button>
          </section>
        </aside>
      </div>
    </div>
  );
}
