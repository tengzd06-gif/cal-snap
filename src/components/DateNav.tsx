import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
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
    <div className="inline-flex h-9 items-center gap-0.5 rounded-full bg-white px-1">
      <button
        type="button"
        aria-label="前一天"
        onClick={() => onChangeDate(shiftDate(selectedDate, -1))}
        className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-500 transition hover:bg-zinc-100 active:scale-95"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      <label className="relative flex cursor-pointer items-center gap-1 px-1.5 py-1 text-xs font-semibold text-zinc-800">
        <Calendar className="h-3.5 w-3.5 text-zinc-400" />
        <span>{formatDateLabel(selectedDate, todayStr)}</span>
        <input
          type="date"
          aria-label="选择日期"
          max={todayStr}
          value={selectedDate}
          onChange={(e) => {
            if (e.target.value) {
              onChangeDate(e.target.value > todayStr ? todayStr : e.target.value);
            }
          }}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </label>

      <button
        type="button"
        aria-label="后一天"
        disabled={isToday}
        onClick={() => onChangeDate(shiftDate(selectedDate, 1))}
        className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-500 transition hover:bg-zinc-100 active:scale-95 disabled:opacity-25"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
