import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getTodayDateString } from '../lib/storage';

interface DateNavProps {
  selectedDate: string;
  onChangeDate: (nextDate: string) => void;
}

function shiftDate(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

function formatDateLabel(dateStr: string, todayStr: string): string {
  if (dateStr === todayStr) return '今天';
  if (dateStr === shiftDate(todayStr, -1)) return '昨天';
  const [, m, d] = dateStr.split('-').map(Number);
  return `${m}月${d}日`;
}

export function DateNav({ selectedDate, onChangeDate }: DateNavProps) {
  const todayStr = getTodayDateString();
  const isToday = selectedDate >= todayStr;

  return (
    <div className="flex items-center justify-between px-1">
      <button
        type="button"
        aria-label="前一天"
        onClick={() => onChangeDate(shiftDate(selectedDate, -1))}
        className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-900 text-zinc-300 active:scale-95"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-zinc-100">
          {formatDateLabel(selectedDate, todayStr)}
        </span>
        <span className="text-xs text-zinc-500">{selectedDate}</span>
        {!isToday && (
          <button
            type="button"
            onClick={() => onChangeDate(todayStr)}
            className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-400 active:scale-95"
          >
            回今天
          </button>
        )}
      </div>

      <button
        type="button"
        aria-label="后一天"
        disabled={isToday}
        onClick={() => onChangeDate(shiftDate(selectedDate, 1))}
        className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-900 text-zinc-300 active:scale-95 disabled:opacity-30"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
