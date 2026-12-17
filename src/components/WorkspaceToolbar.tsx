import { Bell, Calendar, LogIn, LogOut, RefreshCw } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ScheduleStartMode } from '../types/planner';
import { addDaysToDateStr, formatLocalDate } from '../utils/scheduler';

interface WorkspaceToolbarProps {
  selectedDate: string;
  onDateChange: (date: string) => void;
  startMode: ScheduleStartMode;
  onStartModeChange: (mode: ScheduleStartMode) => void;
  onRegenerate: () => void;
  isRegenerating: boolean;
  unreadNotificationsCount: number;
  onOpenNotifications: () => void;
  user: User | null;
  onSignIn: () => void;
  onSignOut: () => void;
  authBusy: boolean;
}

export function WorkspaceToolbar({
  selectedDate,
  onDateChange,
  startMode,
  onStartModeChange,
  onRegenerate,
  isRegenerating,
  unreadNotificationsCount,
  onOpenNotifications,
  user,
  onSignIn,
  onSignOut,
  authBusy,
}: WorkspaceToolbarProps) {
  const todayStr = formatLocalDate(new Date());
  const tomorrowStr = addDaysToDateStr(todayStr, 1);

  return (
    <div className="bg-white border-b border-slate-200">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => onDateChange(todayStr)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedDate === todayStr
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bugun
            </button>
            <button
              type="button"
              onClick={() => onDateChange(tomorrowStr)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedDate === tomorrowStr
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Ertaga
            </button>
          </div>

          <label className="inline-flex items-center gap-2 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700">
            <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
            <span className="sr-only">Reja sanasi</span>
            <input
              type="date"
              aria-label="Reja sanasi"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) onDateChange(e.target.value);
              }}
              className="font-mono text-xs text-slate-800 bg-transparent focus:outline-none"
            />
          </label>

          {selectedDate === todayStr && (
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => onStartModeChange('full_day')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  startMode === 'full_day'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                To‘liq kun
              </button>
              <button
                type="button"
                onClick={() => onStartModeChange('from_now')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  startMode === 'from_now'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Hozirdan
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onRegenerate}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-[#1D4ED8] transition-transform duration-300 ${
                isRegenerating ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
            <span>Rejani qayta tuzish</span>
          </button>

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={`Bildirishnomalar (${unreadNotificationsCount} ta)`}
            className="relative inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
          >
            <Bell className="w-3.5 h-3.5 text-slate-600 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Bildirishnomalar</span>
            <span className="font-mono tabular-nums text-xs font-semibold text-[#1D4ED8]">
              {unreadNotificationsCount}
            </span>
          </button>

          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              disabled={authBusy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <LogOut className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
              <span className="max-w-[110px] truncate">{user.displayName || user.email || 'Chiqish'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={authBusy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <LogIn className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" aria-hidden="true" />
              <span className="sm:hidden">Sinxronlash</span>
              <span className="hidden sm:inline">Google bilan sinxronlash</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
