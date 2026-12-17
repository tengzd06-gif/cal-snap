import { Check, Flame } from 'lucide-react';
import type { StreakSummary } from '../lib/streak';

interface StreakCardProps {
  summary: StreakSummary;
  onJumpToDate: (date: string) => void;
}

export function StreakCard({ summary, onJumpToDate }: StreakCardProps) {
  const { currentStreak, bestStreak, totalDays, todayChecked, weekDays } = summary;
  const hasStreak = currentStreak > 0;

  const statusText = todayChecked
    ? '今日已点亮 · 保持得很好'
    : currentStreak > 0
      ? '今天记一笔即可延续连胜'
      : '记录任意饮食或运动即自动打卡';

  return (
    <div className="rounded-[24px] bg-white p-4 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
              hasStreak
                ? 'bg-gradient-to-br from-[#FDF3EC] to-[#FAE4D2] text-[#D97745]'
                : 'bg-[#F7F5F0] text-stone-400'
            }`}
          >
            <Flame className={`h-6 w-6 ${hasStreak ? 'fill-[#D97745]/25' : ''}`} />
          </div>

          <div>
            <div className="flex items-baseline gap-1.5">
              <span
                className={`text-2xl font-bold tracking-tight tabular-nums ${
                  hasStreak ? 'text-stone-900' : 'text-stone-400'
                }`}
              >
                {currentStreak}
              </span>
              <span className="text-xs font-semibold text-stone-600">天连续打卡</span>
            </div>
            <p className="mt-0.5 text-[11px] text-stone-400">{statusText}</p>
          </div>
        </div>

        <div className="text-right text-[11px] tabular-nums text-stone-400">
          <p>
            最长 <span className="font-semibold text-stone-600">{bestStreak}</span> 天
          </p>
          <p className="mt-0.5">
            累计 <span className="font-semibold text-stone-600">{totalDays}</span> 天
          </p>
        </div>
      </div>

      {/* Duolingo-style 7-day weekly streak strip */}
      <div className="mt-4 grid grid-cols-7 gap-1.5 rounded-2xl bg-[#F7F5F0] p-2.5">
        {weekDays.map((day, idx) => {
          const prevChecked = idx > 0 && weekDays[idx - 1].checked;
          const nextChecked = idx < weekDays.length - 1 && weekDays[idx + 1].checked;
          const canJump = !day.isFuture && !day.checked;

          return (
            <button
              key={day.date}
              type="button"
              disabled={day.isFuture}
              onClick={() => {
                if (!day.isFuture) onJumpToDate(day.date);
              }}
              title={
                day.isFuture
                  ? `${day.date}`
                  : day.checked
                    ? `${day.date} 已记录`
                    : `${day.date} 点击补记`
              }
              className="group relative flex flex-col items-center gap-1.5 py-0.5 disabled:cursor-default"
            >
              <span
                className={`text-[10px] font-medium ${
                  day.isToday
                    ? 'font-bold text-[#234E3E]'
                    : day.checked
                      ? 'text-stone-600'
                      : 'text-stone-400'
                }`}
              >
                {day.isToday ? '今' : day.label}
              </span>

              {/* Connector bar between consecutive checked days */}
              <div className="relative flex w-full items-center justify-center">
                {day.checked && prevChecked && (
                  <span
                    aria-hidden="true"
                    className="absolute right-1/2 left-0 h-2 bg-[#F6D7C1]"
                  />
                )}
                {day.checked && nextChecked && (
                  <span
                    aria-hidden="true"
                    className="absolute right-0 left-1/2 h-2 bg-[#F6D7C1]"
                  />
                )}

                <span
                  className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-semibold transition ${
                    day.checked
                      ? 'bg-[#D97745] text-white shadow-[0_2px_6px_rgba(217,119,69,0.28)]'
                      : day.isToday
                        ? 'border-2 border-dashed border-[#D97745] bg-white text-[#D97745]'
                        : day.isFuture
                          ? 'bg-white/60 text-stone-300'
                          : 'border border-dashed border-stone-300 bg-white text-stone-400 group-active:scale-95'
                  }`}
                >
                  {day.checked ? (
                    <Check className="h-4 w-4 stroke-[2.5]" />
                  ) : day.isFuture ? (
                    '·'
                  ) : (
                    <span className="text-[10px]">{canJump ? '补' : ''}</span>
                  )}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
