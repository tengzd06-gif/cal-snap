import { useMemo, useState } from 'react';
import { Award, CalendarDays, Check, ChevronDown, ChevronRight } from 'lucide-react';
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
    ? '今日已盖章，继续保持'
    : currentStreak > 0
      ? '今天记一笔即可延续连胜'
      : '记录任意饮食或运动即自动打卡';

  return (
    <div className="rounded-ticket border-2 border-ink bg-ticket text-ink shadow-ticket">
      {/* Upper Ticket: Streak Counter + Tilted Stamp */}
      <div className="px-5 pt-4 pb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5 tabular-nums">
              <span className="text-[56px] font-black leading-[0.95] tracking-tight text-ink">
                {currentStreak}
              </span>
              <span className="text-[16px] font-bold text-muted">天</span>
            </div>
            <p className="mt-1.5 text-xs font-medium text-muted">{statusText}</p>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-2">
            <span
              className={`rotate-[4deg] rounded-stamp border-2 bg-ticket px-2.5 py-0.5 text-xs font-extrabold tracking-wide ${
                hasStreak ? 'border-stamp text-stamp' : 'border-muted text-muted'
              }`}
            >
              {hasStreak ? '连胜中' : '待重启'}
            </span>
            <p className="text-xs font-medium tabular-nums text-muted">
              最长 <strong className="font-bold text-ink">{bestStreak}</strong> · 累计{' '}
              <strong className="font-bold text-ink">{totalDays}</strong> 天
            </p>
          </div>
        </div>
      </div>

      {/* Perforated Dashed Divider + Edge Notches */}
      <div className="relative flex items-center py-0.5">
        <span
          aria-hidden="true"
          className="h-5 w-2.5 shrink-0 rounded-r-full border-y-2 border-r-2 border-ink bg-paper"
        />
        <div className="mx-2 flex-1 border-t-2 border-dashed border-dash" />
        <span
          aria-hidden="true"
          className="h-5 w-2.5 shrink-0 rounded-l-full border-y-2 border-l-2 border-ink bg-paper"
        />
      </div>

      {/* Lower Ticket: 7-day check-in strip + Medal Preview + Heatmap */}
      <div className="space-y-4 px-5 pt-3.5 pb-4">
        <div className="grid grid-cols-7 gap-1.5">
          {weekDays.map((day) => {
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
                className="group flex flex-col items-center gap-1.5 py-0.5 transition duration-150 active:scale-[0.97] disabled:cursor-default"
              >
                <span
                  className={`text-xs font-bold ${
                    day.isToday
                      ? 'text-stamp'
                      : day.checked
                        ? 'text-ink'
                        : 'text-muted'
                  }`}
                >
                  {day.isToday ? '今' : day.label}
                </span>

                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-inner text-xs font-extrabold transition duration-150 ${
                    day.checked
                      ? 'bg-ink text-white'
                      : day.isToday
                        ? 'border-2 border-stamp bg-ticket text-stamp'
                        : day.isFuture
                          ? 'bg-track text-muted/60'
                          : 'border-[1.5px] border-dashed border-line bg-paper text-muted'
                  }`}
                >
                  {day.checked ? (
                    <Check className="h-4 w-4 stroke-[2.8]" />
                  ) : day.isFuture ? (
                    '·'
                  ) : canJump ? (
                    '补'
                  ) : (
                    ''
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {/* Compact Featured 3-Medal Preview + Gallery Entry */}
        <div className="space-y-2.5 border-t-[1.5px] border-line pt-3">
          <button
            type="button"
            onClick={onOpenMedals}
            className="flex min-h-[36px] w-full items-center justify-between text-left transition duration-150 active:opacity-75"
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-ink">
              <Award className="h-4 w-4 text-stamp" />
              <span>勋章陈列馆 ({unlockedCount}/{milestones.length})</span>
            </span>
            <span className="inline-flex items-center gap-0.5 text-xs font-bold text-stamp">
              <span>全部藏品</span>
              <ChevronRight className="h-4 w-4" />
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
                  className={`flex flex-col items-center rounded-inner border-[1.5px] px-1.5 py-2.5 text-center transition duration-150 active:scale-[0.97] ${
                    unlocked
                      ? 'border-line bg-paper/70'
                      : 'border-dashed border-line bg-paper/30'
                  }`}
                >
                  <MedalBadge id={ms.id} unlocked={unlocked} size="sm" />
                  <p
                    className={`mt-1.5 w-full truncate text-xs font-bold ${
                      unlocked ? 'text-ink' : 'text-muted'
                    }`}
                  >
                    {ms.title}
                  </p>
                  <p
                    className={`mt-0.5 w-full truncate text-xs tabular-nums ${
                      unlocked ? 'font-semibold text-stamp' : 'text-muted'
                    }`}
                  >
                    {unlocked ? `${ms.unlockedAt?.slice(5)}` : ms.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Expandable 12-week Heatmap */}
        <div className="border-t-[1.5px] border-line pt-2.5">
          <button
            type="button"
            onClick={() => setShowHeatmap((v) => !v)}
            className="flex min-h-[36px] w-full items-center justify-between text-xs font-bold text-muted transition duration-150 active:opacity-75"
          >
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-4 w-4 text-ink" />
              <span>近 12 周坚持热力图</span>
            </span>
            <ChevronDown
              className={`h-4 w-4 transition-transform ${
                showHeatmap ? 'rotate-180' : ''
              }`}
            />
          </button>

          {showHeatmap && (
            <div className="mt-2.5 space-y-2 rounded-inner border-[1.5px] border-line bg-paper/70 p-3">
              <div className="grid grid-cols-12 gap-1">
                {heatmapWeeks.map((week, wIdx) => (
                  <div key={wIdx} className="flex flex-col gap-1">
                    {week.map((cell) => {
                      const colorClass = cell.isFuture
                        ? 'bg-ticket/50'
                        : cell.count >= 3
                          ? 'bg-ink'
                          : cell.count >= 1
                            ? 'bg-stamp'
                            : 'bg-line';
                      const isSelected = selectedCell?.date === cell.date;

                      return (
                        <button
                          key={cell.date}
                          type="button"
                          disabled={cell.isFuture}
                          onClick={() => setSelectedCell(cell)}
                          title={cell.date}
                          className={`aspect-square w-full rounded-[4px] transition ${colorClass} ${
                            isSelected ? 'ring-2 ring-ink' : ''
                          }`}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                {selectedCell ? (
                  <span>
                    {selectedCell.date}：
                    {selectedCell.count > 0 ? (
                      <strong className="font-bold text-ink">已记 {selectedCell.count} 笔</strong>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onJumpToDate(selectedCell.date)}
                        className="font-bold text-stamp underline"
                      >
                        未记录 · 去补记
                      </button>
                    )}
                  </span>
                ) : (
                  <span>点格子查看当日详情</span>
                )}

                <div className="flex items-center gap-1">
                  <span>少</span>
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-line" />
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-stamp" />
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-ink" />
                  <span>多</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
