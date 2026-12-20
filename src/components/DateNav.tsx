import { useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { getTodayDateString } from '../lib/storage';

interface DateNavProps {
  selectedDate: string;
  onChangeDate: (nextDate: string) => void;
}

function shiftDate(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return formatYmd(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
}

function formatYmd(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function formatDateLabel(dateStr: string, todayStr: string): string {
  if (dateStr === todayStr) return '今天';
  if (dateStr === shiftDate(todayStr, -1)) return '昨天';
  const [, m, d] = dateStr.split('-').map(Number);
  return `${m}月${d}日`;
}

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

export function DateNav({ selectedDate, onChangeDate }: DateNavProps) {
  const todayStr = getTodayDateString();
  const isToday = selectedDate >= todayStr;

  const [pickerOpen, setPickerOpen] = useState(false);
  const [viewYear, setViewYear] = useState(() => Number(selectedDate.slice(0, 4)));
  const [viewMonth, setViewMonth] = useState(() => Number(selectedDate.slice(5, 7))); // 1..12

  const openPicker = () => {
    setViewYear(Number(selectedDate.slice(0, 4)));
    setViewMonth(Number(selectedDate.slice(5, 7)));
    setPickerOpen(true);
  };

  const shiftMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth - 1 + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth() + 1);
  };

  const calendarCells = useMemo(() => {
    const firstDayWeekday = new Date(viewYear, viewMonth - 1, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
    const cells: Array<{ day: number; ymd: string } | null> = [];
    for (let i = 0; i < firstDayWeekday; i += 1) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push({ day, ymd: formatYmd(viewYear, viewMonth, day) });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const todayYear = Number(todayStr.slice(0, 4));
  const todayMonth = Number(todayStr.slice(5, 7));
  const isCurrentOrFutureMonth =
    viewYear > todayYear || (viewYear === todayYear && viewMonth >= todayMonth);

  return (
    <>
      <div className="inline-flex h-9 items-center gap-0.5 rounded-full border border-line bg-surface px-1 shadow-card">
        <button
          type="button"
          aria-label="前一天"
          onClick={() => onChangeDate(shiftDate(selectedDate, -1))}
          className="flex h-7 w-7 items-center justify-center rounded-full text-muted transition duration-150 hover:bg-paper active:scale-[0.97]"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={openPicker}
          className="flex items-center gap-1 px-1.5 py-1 text-xs font-semibold text-ink transition duration-150 active:opacity-70"
        >
          <Calendar className="h-3.5 w-3.5 text-muted" />
          <span>{formatDateLabel(selectedDate, todayStr)}</span>
        </button>

        <button
          type="button"
          aria-label="后一天"
          disabled={isToday}
          onClick={() => onChangeDate(shiftDate(selectedDate, 1))}
          className="flex h-7 w-7 items-center justify-center rounded-full text-muted transition duration-150 hover:bg-paper active:scale-[0.97] disabled:opacity-25"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {pickerOpen && (
        <div
          onClick={() => setPickerOpen(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/25 backdrop-blur-xs sm:items-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[28px] bg-[#EDEDED] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-stone-900 shadow-2xl sm:rounded-[28px]"
          >
            <div className="flex items-center justify-between pb-3">
              <div className="flex items-center gap-2">
                <span className="text-base font-bold text-stone-900">
                  {viewYear}年{viewMonth}月
                </span>
                {!isToday && (
                  <button
                    type="button"
                    onClick={() => {
                      onChangeDate(todayStr);
                      setPickerOpen(false);
                    }}
                    className="rounded-full bg-[#234E3E]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#234E3E] active:scale-95"
                  >
                    回今天
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="上个月"
                  onClick={() => shiftMonth(-1)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-stone-600 active:scale-95"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="下个月"
                  disabled={isCurrentOrFutureMonth}
                  onClick={() => shiftMonth(1)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-stone-600 active:scale-95 disabled:opacity-30"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="关闭日历"
                  onClick={() => setPickerOpen(false)}
                  className="ml-1 flex h-8 w-8 items-center justify-center rounded-full bg-white text-stone-500 active:scale-95"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="rounded-[22px] bg-white p-3.5 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
              <div className="grid grid-cols-7 pb-2 text-center text-[11px] font-medium text-stone-400">
                {WEEKDAYS.map((w) => (
                  <span key={w}>{w}</span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-y-1 text-center">
                {calendarCells.map((cell, idx) => {
                  if (!cell) {
                    return <span key={`empty-${idx}`} />;
                  }
                  const isFuture = cell.ymd > todayStr;
                  const isSelected = cell.ymd === selectedDate;
                  const isCellToday = cell.ymd === todayStr;

                  return (
                    <button
                      key={cell.ymd}
                      type="button"
                      disabled={isFuture}
                      onClick={() => {
                        onChangeDate(cell.ymd);
                        setPickerOpen(false);
                      }}
                      className={`relative mx-auto flex h-9 w-9 items-center justify-center rounded-full text-xs font-semibold tabular-nums transition ${
                        isSelected
                          ? 'bg-[#234E3E] text-white'
                          : isFuture
                            ? 'text-stone-300'
                            : 'text-stone-800 active:bg-[#EDEDED]'
                      }`}
                    >
                      {cell.day}
                      {isCellToday && !isSelected && (
                        <span className="absolute bottom-1 h-1 w-1 rounded-full bg-[#D97745]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
