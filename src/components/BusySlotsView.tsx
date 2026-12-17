import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Clock, Plus, Trash2 } from 'lucide-react';
import type { BusySlot, DailyScheduleResult, PlannerPreferences } from '../types/planner';
import { formatDurationUz, parseTimeToMinutes } from '../utils/scheduler';

interface BusySlotsViewProps {
  selectedDate: string;
  busySlots: BusySlot[];
  preferences: PlannerPreferences;
  schedule: DailyScheduleResult;
  onAddBusySlot: (slot: Omit<BusySlot, 'id' | 'ownerId'>) => void;
  onDeleteBusySlot: (slotId: string) => void;
  onSavePreferences: (prefs: PlannerPreferences) => void;
}

export function BusySlotsView({
  selectedDate,
  busySlots,
  preferences,
  schedule,
  onAddBusySlot,
  onDeleteBusySlot,
  onSavePreferences,
}: BusySlotsViewProps) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(selectedDate);
  const [startTime, setStartTime] = useState('14:00');
  const [endTime, setEndTime] = useState('15:30');
  const [recurringDaily, setRecurringDaily] = useState(false);
  const [error, setError] = useState('');

  const [workStart, setWorkStart] = useState(preferences.workStart);
  const [workEnd, setWorkEnd] = useState(preferences.workEnd);
  const [breakMinutes, setBreakMinutes] = useState(String(preferences.breakMinutes));
  const [prefSaved, setPrefSaved] = useState('');

  const handleAddSlot = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (trimmed.length < 2) {
      setError('Band vaqt nomi kamida 2 ta belgidan iborat bo‘lishi kerak.');
      return;
    }
    const startMin = parseTimeToMinutes(startTime);
    const endMin = parseTimeToMinutes(endTime);
    if (endMin <= startMin) {
      setError('Tugash vaqti boshlanish vaqtidan keyin bo‘lishi shart.');
      return;
    }
    setError('');
    onAddBusySlot({
      title: trimmed,
      date: date || selectedDate,
      startTime,
      endTime,
      recurringDaily,
    });
    setTitle('');
  };

  const handlePrefsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const s = parseTimeToMinutes(workStart);
    const en = parseTimeToMinutes(workEnd);
    if (en <= s + 30) {
      setError('Ish tugash vaqti boshlanishidan kamida 30 daqiqa keyin bo‘lishi kerak.');
      return;
    }
    const brk = Math.max(0, Math.min(60, Number(breakMinutes) || 0));
    onSavePreferences({ workStart, workEnd, breakMinutes: brk });
    setPrefSaved('Ish kuni sozlamalari yangilandi.');
    setTimeout(() => setPrefSaved(''), 2500);
  };

  const total = Math.max(1, schedule.totalWorkMinutes);
  const busyPct = Math.round((schedule.busyMinutes / total) * 100);
  const taskPct = Math.round((schedule.scheduledTaskMinutes / total) * 100);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 space-y-6">
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h1 className="font-display text-base font-semibold text-slate-900">
              Band vaqt qo‘shish
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Darslar, uchrashuvlar yoki tanaffuslarni kiriting — reja generatori ularni chetlab o‘tadi.
            </p>
          </div>

          <form onSubmit={handleAddSlot} className="space-y-3.5">
            {error && (
              <div
                role="alert"
                className="px-3 py-2 text-xs text-[#DC2626] bg-red-50 border border-red-200 rounded-lg"
              >
                {error}
              </div>
            )}

            <div>
              <label htmlFor="busy-title" className="block text-xs font-medium text-slate-700 mb-1">
                Mashg‘ulot nomi
              </label>
              <input
                id="busy-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Masalan: Jamoa uchrashuvi"
                maxLength={120}
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div>
              <label htmlFor="busy-date" className="block text-xs font-medium text-slate-700 mb-1">
                Sana
              </label>
              <input
                id="busy-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 font-mono text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="busy-start" className="block text-xs font-medium text-slate-700 mb-1">
                  Boshlanish
                </label>
                <input
                  id="busy-start"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2 font-mono text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
              <div>
                <label htmlFor="busy-end" className="block text-xs font-medium text-slate-700 mb-1">
                  Tugash
                </label>
                <input
                  id="busy-end"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-3 py-2 font-mono text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={recurringDaily}
                onChange={(e) => setRecurringDaily(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
              />
              <span>Har kuni takrorlansin</span>
            </label>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Band vaqtni qo‘shish</span>
            </button>
          </form>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Ish kuni chegaralari
          </h2>
          <form onSubmit={handlePrefsSubmit} className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="work-start" className="block text-xs font-medium text-slate-700 mb-1">
                  Boshlanish
                </label>
                <input
                  id="work-start"
                  type="time"
                  value={workStart}
                  onChange={(e) => setWorkStart(e.target.value)}
                  className="w-full px-2.5 py-1.5 font-mono text-xs text-slate-900 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="work-end" className="block text-xs font-medium text-slate-700 mb-1">
                  Tugash
                </label>
                <input
                  id="work-end"
                  type="time"
                  value={workEnd}
                  onChange={(e) => setWorkEnd(e.target.value)}
                  className="w-full px-2.5 py-1.5 font-mono text-xs text-slate-900 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="break-min" className="block text-xs font-medium text-slate-700 mb-1">
                  Tanaffus (daq)
                </label>
                <input
                  id="break-min"
                  type="number"
                  min={0}
                  max={60}
                  step={5}
                  value={breakMinutes}
                  onChange={(e) => setBreakMinutes(e.target.value)}
                  className="w-full px-2.5 py-1.5 font-mono text-xs tabular-nums text-slate-900 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            {prefSaved && <p className="text-xs text-[#16A34A]">{prefSaved}</p>}
            <button
              type="submit"
              className="w-full px-4 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors"
            >
              Sozlamalarni saqlash
            </button>
          </form>
        </section>
      </div>

      <div className="lg:col-span-7 space-y-6">
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Kunlik vaqt taqsimoti ({schedule.date})
            </h2>
            <span className="font-mono text-xs tabular-nums text-slate-500">
              Jami: {formatDurationUz(schedule.totalWorkMinutes)}
            </span>
          </div>

          <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden flex">
            <div
              style={{ width: `${busyPct}%` }}
              className="h-full bg-slate-500 transition-all duration-300"
              title={`Band vaqt: ${formatDurationUz(schedule.busyMinutes)}`}
            />
            <div
              style={{ width: `${taskPct}%` }}
              className="h-full bg-[#1D4ED8] transition-all duration-300"
              title={`Vazifalar: ${formatDurationUz(schedule.scheduledTaskMinutes)}`}
            />
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span>Band: <strong className="font-mono tabular-nums text-slate-900">{formatDurationUz(schedule.busyMinutes)}</strong></span>
            <span>Vazifalar: <strong className="font-mono tabular-nums text-[#1D4ED8]">{formatDurationUz(schedule.scheduledTaskMinutes)}</strong></span>
            <span>Bo‘sh: <strong className="font-mono tabular-nums text-[#16A34A]">{formatDurationUz(schedule.freeMinutes)}</strong></span>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Kiritilgan band vaqtlar ({busySlots.length})
            </h2>
          </div>

          {busySlots.length === 0 ? (
            <div className="py-12 px-6 text-center">
              <Clock className="w-8 h-8 text-slate-400 mx-auto mb-2" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-900">Band vaqtlar kiritilmagan</p>
              <p className="text-xs text-slate-500 mt-1">
                Chapdagi forma orqali band soatlaringizni qo‘shing.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              <AnimatePresence initial={false}>
                {busySlots.map((slot) => (
                  <motion.div
                    key={slot.id}
                    layout
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ duration: 0.18 }}
                    className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{slot.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                        {slot.startTime} – {slot.endTime} · {slot.recurringDaily ? 'Har kuni' : slot.date}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteBusySlot(slot.id)}
                      aria-label={`${slot.title} band vaqtini o‘chirish`}
                      className="p-2 text-slate-400 hover:text-[#DC2626] hover:bg-red-50 rounded-lg transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
