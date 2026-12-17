import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import type { Priority, Task } from '../types/planner';

interface TaskModalProps {
  isOpen: boolean;
  editingTask: Task | null;
  defaultDate: string;
  onClose: () => void;
  onSave: (payload: {
    title: string;
    description: string;
    deadline: string;
    durationMinutes: number;
    priority: Priority;
    category: string;
  }) => void;
}

const CATEGORIES = ['Ish', 'Loyiha', 'O‘qish', 'Uchrashuv', 'Shaxsiy'];

export function TaskModal({
  isOpen,
  editingTask,
  defaultDate,
  onClose,
  onSave,
}: TaskModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [deadline, setDeadline] = useState(`${defaultDate}T17:00`);
  const [durationMinutes, setDurationMinutes] = useState('60');
  const [priority, setPriority] = useState<Priority>('high');
  const [category, setCategory] = useState('Ish');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description ?? '');
      setDeadline(editingTask.deadline.slice(0, 16));
      setDurationMinutes(String(editingTask.durationMinutes));
      setPriority(editingTask.priority);
      setCategory(editingTask.category || 'Ish');
    } else {
      setTitle('');
      setDescription('');
      setDeadline(`${defaultDate}T17:00`);
      setDurationMinutes('60');
      setPriority('high');
      setCategory('Ish');
    }
    setError('');
  }, [isOpen, editingTask, defaultDate]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 2) {
      setError('Vazifa nomi kamida 2 ta belgidan iborat bo‘lishi kerak.');
      return;
    }
    if (!deadline) {
      setError('Muddat vaqtini belgilash majburiy.');
      return;
    }
    const dur = Number(durationMinutes);
    if (!Number.isFinite(dur) || dur < 5 || dur > 480) {
      setError('Davomiylik 5 dan 480 daqiqagacha bo‘lishi kerak.');
      return;
    }

    onSave({
      title: trimmedTitle,
      description: description.trim(),
      deadline,
      durationMinutes: Math.round(dur),
      priority,
      category: category.trim() || 'Ish',
    });
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="task-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px]"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <h2 id="task-modal-title" className="font-display text-lg font-semibold text-slate-900">
                {editingTask ? 'Vazifani tahrirlash' : 'Yangi vazifa qo‘shish'}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Oynani yopish"
                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {error && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 text-xs font-medium text-[#DC2626] bg-red-50 border border-red-200 rounded-lg"
                >
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="task-title" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Vazifa nomi
                </label>
                <input
                  id="task-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Masalan: Diplom ishi taqdimotini tayyorlash"
                  maxLength={160}
                  className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="task-deadline" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Muddat (Deadline)
                  </label>
                  <input
                    id="task-deadline"
                    type="datetime-local"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full px-3 py-2 font-mono text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
                  />
                </div>

                <div>
                  <label htmlFor="task-duration" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Davomiylik (daqiqa)
                  </label>
                  <input
                    id="task-duration"
                    type="number"
                    min={5}
                    max={480}
                    step={5}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                    className="w-full px-3.5 py-2 font-mono text-sm tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="task-priority" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Ustuvorlik
                  </label>
                  <select
                    id="task-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as Priority)}
                    className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
                  >
                    <option value="critical">Juda muhim</option>
                    <option value="high">Yuqori</option>
                    <option value="medium">O‘rta</option>
                    <option value="low">Past</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="task-category" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Toifa
                  </label>
                  <select
                    id="task-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="task-description" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Qo‘shimcha izoh (ixtiyoriy)
                </label>
                <textarea
                  id="task-description"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={600}
                  placeholder="Vazifa tafsilotlari yoki kerakli resurslar..."
                  className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 resize-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors"
                >
                  {editingTask ? 'Saqlash' : 'Vazifani qo‘shish'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
