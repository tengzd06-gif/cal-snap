import { useState } from 'react';
import { Award, CalendarDays, Check, ChevronDown, Download, Flame, Sparkles, X } from 'lucide-react';
import type { HeatmapCell, StreakMilestone, StreakSummary } from '../lib/streak';
import { MedalBadge } from './MedalBadge';

const TIER_LABEL: Record<StreakMilestone['tier'], string> = {
  bronze: '铜质典藏',
  silver: '铂银高光',
  gold: '鎏金臻品',
  prismatic: '幻彩稀有',
};

interface StreakCardProps {
  summary: StreakSummary;
  onJumpToDate: (date: string) => void;
}

export function StreakCard({ summary, onJumpToDate }: StreakCardProps) {
  const { currentStreak, bestStreak, totalDays, todayChecked, weekDays, milestones, heatmapWeeks } =
    summary;
  const hasStreak = currentStreak > 0;

  const [showHeatmap, setShowHeatmap] = useState(false);
  const [selectedCell, setSelectedCell] = useState<HeatmapCell | null>(null);
  const [inspectMedal, setInspectMedal] = useState<StreakMilestone | null>(null);
  const [exporting, setExporting] = useState(false);

  const unlockedCount = milestones.filter((m) => Boolean(m.unlockedAt)).length;
  const streakMilestones = milestones.filter((m) => m.category === 'streak');
  const highlightMilestones = milestones.filter((m) => m.category === 'highlight');

  const statusText = todayChecked
    ? '今日已点亮 · 保持得很好'
    : currentStreak > 0
      ? '今天记一笔即可延续连胜'
      : '记录任意饮食或运动即自动打卡';

  const handleExportMemorialCard = async () => {
    setExporting(true);
    try {
      const rows = Math.ceil(milestones.length / 3);
      const heatmapTop = 278 + rows * 114 + 36;
      const canvas = document.createElement('canvas');
      canvas.width = 750;
      canvas.height = heatmapTop + 340;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Warm paper background
      ctx.fillStyle = '#F7F5F0';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Header band
      ctx.fillStyle = '#234E3E';
      ctx.fillRect(0, 0, canvas.width, 190);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 40px system-ui, -apple-system, sans-serif';
      ctx.fillText('拍卡 · 自律打卡纪念卡', 48, 86);

      ctx.fillStyle = '#CBE0D6';
      ctx.font = '500 22px system-ui, -apple-system, sans-serif';
      ctx.fillText(`连续坚持 ${currentStreak} 天 · 历史最长 ${bestStreak} 天 · 累计 ${totalDays} 天`, 48, 136);

      // Milestone badges block
      ctx.fillStyle = '#1C1917';
      ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
      ctx.fillText(`习惯里程碑 (${unlockedCount}/${milestones.length})`, 48, 250);

      milestones.forEach((ms, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        const x = 48 + col * 224;
        const y = 278 + row * 114;
        const unlocked = Boolean(ms.unlockedAt);

        ctx.fillStyle = unlocked ? '#FFFFFF' : '#ECE9E0';
        ctx.beginPath();
        ctx.roundRect(x, y, 206, 98, 20);
        ctx.fill();

        ctx.fillStyle = unlocked ? '#234E3E' : '#A8A29E';
        ctx.font = 'bold 21px system-ui, -apple-system, sans-serif';
        ctx.fillText(ms.title, x + 18, y + 40);

        ctx.fillStyle = unlocked ? '#D97745' : '#A8A29E';
        ctx.font = '500 16px system-ui, -apple-system, sans-serif';
        ctx.fillText(unlocked ? `${ms.unlockedAt} 达成` : ms.subtitle.slice(0, 12), x + 18, y + 72);
      });

      // 12-week heatmap block
      ctx.fillStyle = '#1C1917';
      ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
      ctx.fillText('近 12 周打卡足迹', 48, heatmapTop);

      heatmapWeeks.forEach((week, wIdx) => {
        week.forEach((cell, dIdx) => {
          const cx = 48 + wIdx * 55;
          const cy = heatmapTop + 28 + dIdx * 34;
          if (cell.isFuture) {
            ctx.fillStyle = '#ECE9E0';
          } else if (cell.count >= 3) {
            ctx.fillStyle = '#234E3E';
          } else if (cell.count >= 1) {
            ctx.fillStyle = '#D97745';
          } else {
            ctx.fillStyle = '#E5E1D8';
          }
          ctx.beginPath();
          ctx.roundRect(cx, cy, 42, 24, 6);
          ctx.fill();
        });
      });

      ctx.fillStyle = '#78716C';
      ctx.font = '500 19px system-ui, -apple-system, sans-serif';
      ctx.fillText('每一克认真记录，都在雕刻未来的轮廓 · 拍卡 CalSnap', 48, heatmapTop + 306);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/png'),
      );
      if (!blob) return;

      const file = new File([blob], `calsnap-streak-${currentStreak}d.png`, {
        type: 'image/png',
      });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: `拍卡连续打卡 ${currentStreak} 天` });
        return;
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `calsnap-streak-${currentStreak}d.png`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4 rounded-[24px] bg-white p-4 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
      {/* Top Streak Counter */}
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

      {/* 7-day weekly streak & back-fill strip */}
      <div className="grid grid-cols-7 gap-1.5 rounded-2xl bg-[#F7F5F0] p-2.5">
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

      {/* Milestone Badges Wall */}
      <div className="space-y-3 border-t border-[#F1EFE9] pt-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700">
            <Award className="h-3.5 w-3.5 text-[#D97745]" />
            <span>勋章陈列柜 ({unlockedCount}/{milestones.length})</span>
          </span>
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExportMemorialCard()}
            className="inline-flex items-center gap-1 rounded-full bg-[#EEF4F1] px-2.5 py-1 text-[10px] font-semibold text-[#234E3E] transition active:scale-95 disabled:opacity-50"
          >
            <Download className="h-3 w-3" />
            <span>{exporting ? '生成中...' : '存纪念卡'}</span>
          </button>
        </div>

        {/* Group 1: Streak Journey */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[11px] font-semibold text-stone-500">
              连击征程 ({streakMilestones.filter((m) => m.unlockedAt).length}/{streakMilestones.length})
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {streakMilestones.map((ms) => {
              const unlocked = Boolean(ms.unlockedAt);
              return (
                <button
                  key={ms.id}
                  type="button"
                  onClick={() => setInspectMedal(ms)}
                  className={`flex flex-col items-center rounded-2xl px-1.5 py-2.5 text-center transition active:scale-95 ${
                    unlocked
                      ? 'bg-gradient-to-b from-[#FAF8F4] to-[#F3EFE6] shadow-[0_2px_10px_rgba(35,40,32,0.04)]'
                      : 'bg-[#F7F5F0]/80'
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

        {/* Group 2: Highlight Achievements */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-0.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500">
              <Sparkles className="h-3 w-3 text-[#234E3E]" />
              <span>拍卡高光 ({highlightMilestones.filter((m) => m.unlockedAt).length}/{highlightMilestones.length})</span>
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {highlightMilestones.map((ms) => {
              const unlocked = Boolean(ms.unlockedAt);
              return (
                <button
                  key={ms.id}
                  type="button"
                  onClick={() => setInspectMedal(ms)}
                  className={`flex flex-col items-center rounded-2xl px-1.5 py-2.5 text-center transition active:scale-95 ${
                    unlocked
                      ? 'bg-gradient-to-b from-[#FAF8F4] to-[#F3EFE6] shadow-[0_2px_10px_rgba(35,40,32,0.04)]'
                      : 'bg-[#F7F5F0]/80'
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
      </div>

      {/* Expandable 12-week Heatmap */}
      <div className="border-t border-[#F1EFE9] pt-2.5">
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
          <div className="mt-2.5 space-y-2 rounded-2xl bg-[#F7F5F0] p-3">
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
                          : 'bg-[#E5E1D8]';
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
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#E5E1D8]" />
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#D97745]" />
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#234E3E]" />
                <span>多</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Medal Detail Showcase Modal */}
      {inspectMedal && (
        <div
          onClick={() => setInspectMedal(null)}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-stone-950/35 px-6 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-xs rounded-[28px] bg-[#F7F5F0] p-6 text-center shadow-2xl animate-[splash-rise_260ms_cubic-bezier(0.2,0.8,0.2,1)_both]"
          >
            <button
              type="button"
              onClick={() => setInspectMedal(null)}
              aria-label="关闭"
              className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full bg-white text-stone-500 shadow-xs"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mt-2 flex justify-center">
              <MedalBadge
                id={inspectMedal.id}
                unlocked={Boolean(inspectMedal.unlockedAt)}
                size="lg"
                interactive3D
                flippable
                code={inspectMedal.code}
                title={inspectMedal.title}
                inscription={inspectMedal.inscription}
                unlockedAt={inspectMedal.unlockedAt}
              />
            </div>
            <p className="mt-2 text-[10px] text-stone-400">拖动 3D 旋转把玩 · 轻点翻看背面铭文</p>

            <div className="mt-2.5 flex items-center justify-center gap-1.5">
              <span className="rounded-full bg-[#EFECE4] px-2 py-0.5 text-[10px] font-semibold text-stone-600">
                {inspectMedal.code}
              </span>
              <span className="rounded-full bg-[#EEF4F1] px-2 py-0.5 text-[10px] font-semibold text-[#234E3E]">
                {TIER_LABEL[inspectMedal.tier]}
              </span>
            </div>

            <h3 className="mt-2 text-xl font-bold text-stone-900">{inspectMedal.title}</h3>
            <p className="mt-1 text-xs font-semibold text-[#D97745]">
              {inspectMedal.unlockedAt
                ? `解锁于 ${inspectMedal.unlockedAt} · ${inspectMedal.subtitle}`
                : `待解锁 · ${inspectMedal.subtitle}`}
            </p>
            <p className="mt-3 rounded-2xl bg-white px-4 py-3 text-xs leading-relaxed text-stone-600 shadow-xs">
              {inspectMedal.inscription}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
