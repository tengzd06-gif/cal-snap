import { useMemo, useState } from 'react';
import { Award, CalendarDays, Check, ChevronDown, ChevronRight, Flame } from 'lucide-react';
import type { HeatmapCell, StreakMilestone, StreakSummary } from '../lib/streak';
import { MedalBadge } from './MedalBadge';

interface StreakCardProps {
  summary: StreakSummary;
  onJumpToDate: (date: string) => void;
  onOpenMedals: () => void;
}

function pickPreviewMedals(milestones: StreakMilestone[]): StreakMilestone[] {
  const unlocked = milestones
    .filter((m) => Boolean(m.unlockedAt))
    .sort((a, b) => (b.unlockedAt ?? '').localeCompare(a.unlockedAt ?? ''));
  const locked = milestones.filter((m) => !m.unlockedAt);

  if (unlocked.length === 0) {
    return milestones.slice(0, 3);
  }
  if (locked.length === 0) {
    return unlocked.slice(0, 3);
  }
  // Up to 2 latest unlocked + 1 next upcoming target
  return [...unlocked.slice(0, 2), locked[0]].slice(0, 3);
}

export function StreakCard({ summary, onJumpToDate, onOpenMedals }: StreakCardProps) {
  const { currentStreak, bestStreak, totalDays, todayChecked, weekDays, milestones, heatmapWeeks } =
    summary;
  const hasStreak = currentStreak > 0;

  const [showHeatmap, setShowHeatmap] = useState(false);
  const [selectedCell, setSelectedCell] = useState<HeatmapCell | null>(null);

  const unlockedCount = milestones.filter((m) => Boolean(m.unlockedAt)).length;
  const previewMedals = useMemo(() => pickPreviewMedals(milestones), [milestones]);

  const statusText = todayChecked
    ? '今日已点亮 · 保持得很好'
    : currentStreak > 0
      ? '今天记一笔即可延续连胜'
      : '记录任意饮食或运动即自动打卡';

  return (
    <div className="space-y-4 rounded-[24px] border border-[#E5E5E5] bg-white p-4 shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
      {/* Top Streak Counter */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
              hasStreak
                ? 'bg-gradient-to-br from-[#FDF3EC] to-[#FAE4D2] text-[#D97745]'
                : 'bg-[#EDEDED] text-stone-400'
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

      {/* 7-day weekly streak & back-fill strip */}
      <div className="grid grid-cols-7 gap-1.5 rounded-2xl bg-[#EDEDED] p-2.5">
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

      {/* Compact Featured 3-Medal Preview + Gallery Entry */}
      <div className="space-y-2.5 border-t border-[#ECECEC] pt-3">
        <button
          type="button"
          onClick={onOpenMedals}
          className="flex w-full items-center justify-between text-left transition active:opacity-75"
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700">
            <Award className="h-3.5 w-3.5 text-[#D97745]" />
            <span>勋章陈列馆 ({unlockedCount}/{milestones.length})</span>
          </span>
          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#234E3E]">
            <span>全部藏品</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </button>

        <div className="grid grid-cols-3 gap-2">
          {previewMedals.map((ms) => {
            const unlocked = Boolean(ms.unlockedAt);
            return (
              <button
                key={ms.id}
                type="button"
                onClick={onOpenMedals}
                className={`flex flex-col items-center rounded-2xl px-1.5 py-2.5 text-center transition active:scale-95 ${
                  unlocked
                    ? 'bg-gradient-to-b from-[#F7F7F7] to-[#ECECEC] shadow-[0_2px_10px_rgba(35,40,32,0.04)]'
                    : 'bg-[#EDEDED]/80'
                }`}
              >
                <MedalBadge id={ms.id} unlocked={unlocked} size="sm" />
                <p
                  className={`mt-1.5 truncate text-[11px] font-bold ${
                    unlocked ? 'text-stone-900' : 'text-stone-400'
                  }`}
                >
                  {ms.title}
                </p>
                <p
                  className={`mt-0.5 truncate text-[9px] tabular-nums ${
                    unlocked ? 'font-semibold text-[#D97745]' : 'text-stone-400'
                  }`}
                >
                  {unlocked ? `${ms.unlockedAt?.slice(5)} 达成` : ms.subtitle}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Expandable 12-week Heatmap */}
      <div className="border-t border-[#ECECEC] pt-2.5">
        <button
          type="button"
          onClick={() => setShowHeatmap((v) => !v)}
          className="flex w-full items-center justify-between text-xs font-medium text-stone-500"
        >
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5 text-[#234E3E]" />
            <span>近 12 周坚持热力图</span>
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform ${
              showHeatmap ? 'rotate-180' : ''
            }`}
          />
        </button>

        {showHeatmap && (
          <div className="mt-2.5 space-y-2 rounded-2xl bg-[#EDEDED] p-3">
            <div className="grid grid-cols-12 gap-1">
              {heatmapWeeks.map((week, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-1">
                  {week.map((cell) => {
                    const colorClass = cell.isFuture
                      ? 'bg-white/50'
                      : cell.count >= 3
                        ? 'bg-[#234E3E]'
                        : cell.count >= 1
                          ? 'bg-[#D97745]'
                          : 'bg-[#E5E5E5]';
                    const isSelected = selectedCell?.date === cell.date;

                    return (
                      <button
                        key={cell.date}
                        type="button"
                        disabled={cell.isFuture}
                        onClick={() => setSelectedCell(cell)}
                        title={cell.date}
                        className={`aspect-square w-full rounded-[4px] transition ${colorClass} ${
                          isSelected ? 'ring-2 ring-stone-800' : ''
                        }`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between text-[10px] text-stone-500">
              {selectedCell ? (
                <span>
                  {selectedCell.date}：
                  {selectedCell.count > 0 ? (
                    <strong className="text-[#234E3E]">已记 {selectedCell.count} 笔</strong>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onJumpToDate(selectedCell.date)}
                      className="font-semibold text-[#D97745] underline"
                    >
                      未记录 · 点此去补记
                    </button>
                  )}
                </span>
              ) : (
                <span>点任意格子查看当日详情或补记</span>
              )}

              <div className="flex items-center gap-1">
                <span>少</span>
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#E5E5E5]" />
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#D97745]" />
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#234E3E]" />
                <span>多</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
