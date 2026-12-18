import { useState } from 'react';
import { Award, Download, Sparkles, X } from 'lucide-react';
import type { StreakMilestone, StreakSummary } from '../lib/streak';
import { MedalBadge } from './MedalBadge';

const TIER_LABEL: Record<StreakMilestone['tier'], string> = {
  bronze: '铜质典藏',
  silver: '铂银高光',
  gold: '鎏金臻品',
  prismatic: '幻彩稀有',
};

interface MedalGalleryViewProps {
  summary: StreakSummary;
}

type FilterMode = 'all' | 'unlocked' | 'locked';

export function MedalGalleryView({ summary }: MedalGalleryViewProps) {
  const { currentStreak, bestStreak, totalDays, milestones, heatmapWeeks } = summary;
  const [filter, setFilter] = useState<FilterMode>('all');
  const [inspectMedal, setInspectMedal] = useState<StreakMilestone | null>(null);
  const [exporting, setExporting] = useState(false);

  const unlockedCount = milestones.filter((m) => Boolean(m.unlockedAt)).length;
  const progressPct = Math.round((unlockedCount / Math.max(1, milestones.length)) * 100);

  const filterList = (list: StreakMilestone[]) => {
    if (filter === 'unlocked') return list.filter((m) => Boolean(m.unlockedAt));
    if (filter === 'locked') return list.filter((m) => !m.unlockedAt);
    return list;
  };

  const streakMilestones = filterList(milestones.filter((m) => m.category === 'streak'));
  const highlightMilestones = filterList(milestones.filter((m) => m.category === 'highlight'));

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

      ctx.fillStyle = '#EDEDED';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#234E3E';
      ctx.fillRect(0, 0, canvas.width, 190);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 40px system-ui, -apple-system, sans-serif';
      ctx.fillText('拍卡 · 自律打卡纪念卡', 48, 86);

      ctx.fillStyle = '#CBE0D6';
      ctx.font = '500 22px system-ui, -apple-system, sans-serif';
      ctx.fillText(
        `连续坚持 ${currentStreak} 天 · 历史最长 ${bestStreak} 天 · 累计 ${totalDays} 天`,
        48,
        136,
      );

      ctx.fillStyle = '#1C1917';
      ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
      ctx.fillText(`勋章陈列馆 (${unlockedCount}/${milestones.length})`, 48, 250);

      milestones.forEach((ms, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        const x = 48 + col * 224;
        const y = 278 + row * 114;
        const unlocked = Boolean(ms.unlockedAt);

        ctx.fillStyle = unlocked ? '#FFFFFF' : '#E5E5E5';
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

      ctx.fillStyle = '#1C1917';
      ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
      ctx.fillText('近 12 周打卡足迹', 48, heatmapTop);

      heatmapWeeks.forEach((week, wIdx) => {
        week.forEach((cell, dIdx) => {
          const cx = 48 + wIdx * 55;
          const cy = heatmapTop + 28 + dIdx * 34;
          if (cell.isFuture) {
            ctx.fillStyle = '#E5E5E5';
          } else if (cell.count >= 3) {
            ctx.fillStyle = '#234E3E';
          } else if (cell.count >= 1) {
            ctx.fillStyle = '#D97745';
          } else {
            ctx.fillStyle = '#E5E5E5';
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

      const file = new File([blob], `calsnap-medals-${unlockedCount}.png`, {
        type: 'image/png',
      });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: `拍卡勋章陈列 (${unlockedCount}/${milestones.length})` });
        return;
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `calsnap-medals-${unlockedCount}.png`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  const renderMedalGrid = (list: StreakMilestone[]) => (
    <div className="grid grid-cols-3 gap-2.5">
      {list.map((ms) => {
        const unlocked = Boolean(ms.unlockedAt);
        return (
          <button
            key={ms.id}
            type="button"
            onClick={() => setInspectMedal(ms)}
            className={`flex flex-col items-center rounded-2xl px-1.5 py-3 text-center transition active:scale-95 ${
              unlocked
                ? 'bg-white shadow-[0_2px_12px_rgba(35,40,32,0.04)]'
                : 'bg-white/55'
            }`}
          >
            <MedalBadge id={ms.id} unlocked={unlocked} size="sm" />
            <p
              className={`mt-2 truncate text-[11px] font-bold ${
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
  );

  return (
    <div className="space-y-4">
      {/* Collection Hero Summary */}
      <div className="rounded-[24px] border border-[#E5E5E5] bg-white p-4 shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
              总收集进度
            </p>
            <p className="mt-0.5 text-2xl font-bold tracking-tight text-stone-900 tabular-nums">
              {unlockedCount} <span className="text-sm font-medium text-stone-400">/ {milestones.length} 枚</span>
            </p>
          </div>
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExportMemorialCard()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#234E3E] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition active:scale-95 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{exporting ? '生成中...' : '存纪念卡'}</span>
          </button>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#ECECEC]">
          <div
            style={{ width: `${progressPct}%` }}
            className="h-full rounded-full bg-gradient-to-r from-[#234E3E] to-[#D97745] transition-all duration-500"
          />
        </div>

        <div className="mt-3 flex items-center gap-1.5">
          {(
            [
              ['all', `全部 (${milestones.length})`],
              ['unlocked', `已点亮 (${unlockedCount})`],
              ['locked', `待解锁 (${milestones.length - unlockedCount})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                filter === key
                  ? 'bg-[#234E3E] text-white'
                  : 'bg-[#EDEDED] text-stone-500'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Group 1: Streak Journey */}
      {streakMilestones.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center gap-1.5 px-1 text-xs font-semibold text-stone-700">
            <Award className="h-3.5 w-3.5 text-[#D97745]" />
            <span>连击征程</span>
          </div>
          {renderMedalGrid(streakMilestones)}
        </section>
      )}

      {/* Group 2: Highlight Achievements */}
      {highlightMilestones.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center gap-1.5 px-1 text-xs font-semibold text-stone-700">
            <Sparkles className="h-3.5 w-3.5 text-[#234E3E]" />
            <span>拍卡高光</span>
          </div>
          {renderMedalGrid(highlightMilestones)}
        </section>
      )}

      {streakMilestones.length === 0 && highlightMilestones.length === 0 && (
        <div className="rounded-3xl bg-white py-12 text-center text-xs text-stone-400">
          当前筛选下暂无勋章
        </div>
      )}

      {/* Medal Detail Showcase Modal */}
      {inspectMedal && (
        <div
          onClick={() => setInspectMedal(null)}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-stone-950/35 px-6 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-xs rounded-[28px] bg-[#EDEDED] p-6 text-center shadow-2xl animate-[splash-rise_260ms_cubic-bezier(0.2,0.8,0.2,1)_both]"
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
              <span className="rounded-full bg-[#ECECEC] px-2 py-0.5 text-[10px] font-semibold text-stone-600">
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
