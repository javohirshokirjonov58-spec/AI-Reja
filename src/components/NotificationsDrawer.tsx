import { AnimatePresence, motion } from 'framer-motion';
import { AlertOctagon, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import type { PlannerNotification } from '../types/planner';

interface NotificationsDrawerProps {
  isOpen: boolean;
  notifications: PlannerNotification[];
  dismissedIds: Set<string>;
  onDismiss: (id: string) => void;
  onResetDismissed: () => void;
  onClose: () => void;
}

export function NotificationsDrawer({
  isOpen,
  notifications,
  dismissedIds,
  onDismiss,
  onResetDismissed,
  onClose,
}: NotificationsDrawerProps) {
  const visible = notifications.filter((n) => !dismissedIds.has(n.id));

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="notif-drawer-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
            onClick={onClose}
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col shadow-2xl"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 id="notif-drawer-title" className="font-display text-base font-semibold text-slate-900">
                  Bildirishnomalar va ogohlantirishlar
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Kechikish xavfi va muddat eslatmalari
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Bildirishnomalarni yopish"
                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {visible.length === 0 ? (
                <div className="py-12 px-4 text-center">
                  <CheckCircle2 className="w-8 h-8 text-[#16A34A] mx-auto mb-3" aria-hidden="true" />
                  <p className="text-sm font-medium text-slate-900">Barcha ogohlantirishlar ko‘rib chiqildi</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Hozircha yangi bildirishnomalar yo‘q.
                  </p>
                  {dismissedIds.size > 0 && (
                    <button
                      type="button"
                      onClick={onResetDismissed}
                      className="mt-4 px-3 py-1.5 text-xs font-medium text-[#1D4ED8] hover:underline"
                    >
                      O‘qilganlarni qayta ko‘rsatish
                    </button>
                  )}
                </div>
              ) : (
                <AnimatePresence initial={false}>
                  {visible.map((item) => {
                    const icon =
                      item.severity === 'critical' ? (
                        <AlertOctagon className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" aria-hidden="true" />
                      ) : item.severity === 'warning' ? (
                        <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
                      ) : (
                        <Info className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" aria-hidden="true" />
                      );

                    return (
                      <motion.div
                        key={item.id}
                        layout
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: 24 }}
                        transition={{ duration: 0.18 }}
                        className="p-4 bg-white border border-slate-200 rounded-xl flex items-start justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          {icon}
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900">{item.title}</p>
                            <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.message}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDismiss(item.id)}
                          aria-label={`${item.title} bildirishnomasini yopish`}
                          className="p-1 text-slate-400 hover:text-slate-700 rounded shrink-0"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
