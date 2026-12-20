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
      const heatmapTop = 286 + rows * 116 + 36;
      const canvas = document.createElement('canvas');
      canvas.width = 750;
      canvas.height = heatmapTop + 340;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Read resolved CSS tokens cleanly from document root
      const rootStyle = getComputedStyle(document.documentElement);
      const cPaper = rootStyle.getPropertyValue('--color-paper').trim() || '#F7F2E7';
      const cTicket = rootStyle.getPropertyValue('--color-ticket').trim() || '#FFFDF8';
      const cInk = rootStyle.getPropertyValue('--color-ink').trim() || '#171512';
      const cStamp = rootStyle.getPropertyValue('--color-stamp').trim() || '#E8482F';
      const cLine = rootStyle.getPropertyValue('--color-line').trim() || '#E0D6BF';
      const cMuted = rootStyle.getPropertyValue('--color-muted').trim() || '#7A7264';

      ctx.fillStyle = cPaper;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Ticket hero header
      ctx.fillStyle = cInk;
      ctx.beginPath();
      ctx.roundRect(52, 52, 650, 152, 22);
      ctx.fill();

      ctx.fillStyle = cTicket;
      ctx.strokeStyle = cInk;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(44, 44, 650, 152, 22);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = cStamp;
      ctx.font = '800 18px system-ui, -apple-system, sans-serif';
      ctx.fillText('拍卡 CAL-SNAP · 勋章纪念卡', 72, 86);

      ctx.fillStyle = cInk;
      ctx.font = '900 44px system-ui, -apple-system, sans-serif';
      ctx.fillText(`勋章。 ${unlockedCount} / ${milestones.length}`, 72, 138);

      ctx.fillStyle = cMuted;
      ctx.font = '600 20px system-ui, -apple-system, sans-serif';
      ctx.fillText(
        `连续 ${currentStreak} 天 · 最长 ${bestStreak} 天 · 累计 ${totalDays} 天`,
        72,
        172,
      );

      ctx.fillStyle = cInk;
      ctx.font = '900 24px system-ui, -apple-system, sans-serif';
      ctx.fillText('全部勋章印记', 48, 256);

      milestones.forEach((ms, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        const x = 48 + col * 224;
        const y = 286 + row * 116;
        const unlocked = Boolean(ms.unlockedAt);

        ctx.fillStyle = cTicket;
        ctx.strokeStyle = unlocked ? cInk : cLine;
        ctx.lineWidth = unlocked ? 3 : 2;
        ctx.beginPath();
        ctx.roundRect(x, y, 206, 98, 18);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = unlocked ? cInk : cMuted;
        ctx.font = '800 20px system-ui, -apple-system, sans-serif';
        ctx.fillText(ms.title, x + 16, y + 40);

        ctx.fillStyle = unlocked ? cStamp : cMuted;
        ctx.font = '700 15px system-ui, -apple-system, sans-serif';
        ctx.fillText(unlocked ? `${ms.unlockedAt}` : '待盖章', x + 16, y + 72);
      });

      ctx.fillStyle = cInk;
      ctx.font = '900 24px system-ui, -apple-system, sans-serif';
      ctx.fillText('近 12 周打卡足迹', 48, heatmapTop);

      heatmapWeeks.forEach((week, wIdx) => {
        week.forEach((cell, dIdx) => {
          const cx = 48 + wIdx * 55;
          const cy = heatmapTop + 28 + dIdx * 34;
          if (cell.isFuture) {
            ctx.fillStyle = cLine;
          } else if (cell.count >= 3) {
            ctx.fillStyle = cInk;
          } else if (cell.count >= 1) {
            ctx.fillStyle = cStamp;
          } else {
            ctx.fillStyle = cLine;
          }
          ctx.beginPath();
          ctx.roundRect(cx, cy, 42, 24, 6);
          ctx.fill();
        });
      });

      ctx.fillStyle = cMuted;
      ctx.font = '600 18px system-ui, -apple-system, sans-serif';
      ctx.fillText('每一克认真记录，都在雕刻未来的轮廓 · 拍卡 CAL-SNAP', 48, heatmapTop + 306);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/png'),
      );
      if (!blob) return;

      const file = new File([blob], `calsnap-medals-${unlockedCount}.png`, {
        type: 'image/png',
      });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `拍卡勋章陈列 (${unlockedCount}/${milestones.length})`,
        });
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
            className={`flex flex-col items-center rounded-inner px-1.5 py-3 text-center transition duration-150 active:scale-[0.97] ${
              unlocked
                ? 'border-2 border-ink bg-ticket'
                : 'border-[1.5px] border-line bg-ticket/70'
            }`}
          >
            <div className={unlocked ? '' : 'grayscale opacity-75'}>
              <MedalBadge id={ms.id} unlocked={unlocked} size="sm" />
            </div>
            <p
              className={`mt-2 w-full truncate text-xs font-extrabold ${
                unlocked ? 'text-ink' : 'text-muted'
              }`}
            >
              {ms.title}
            </p>
            {unlocked ? (
              <span className="mt-1 inline-block rotate-[4deg] rounded-stamp border-[1.5px] border-stamp bg-ticket px-1.5 py-0.5 text-xs font-extrabold leading-none tabular-nums text-stamp">
                {ms.unlockedAt?.slice(5)}
              </span>
            ) : (
              <span className="mt-1 inline-block rounded-full border border-dashed border-stamp/70 px-2 py-0.5 text-xs font-semibold leading-none text-stamp/80">
                待盖章
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Poster-style Heading + Hero Ticket */}
      <div>
        <div className="flex items-center gap-1.5 text-xs font-extrabold tracking-[0.14em]">
          <span className="text-ink">拍卡</span>
          <span className="text-stamp">CAL-SNAP</span>
        </div>
        <h2 className="mt-1.5 text-[34px] font-black leading-none tracking-tight text-ink">
          勋章<span className="text-stamp">。</span>
        </h2>
      </div>

      <div className="rounded-ticket border-2 border-ink bg-ticket p-4 shadow-ticket">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-muted">收集进度</p>
            <p className="mt-0.5 text-[32px] font-black leading-none tracking-tight text-ink tabular-nums">
              {unlockedCount}{' '}
              <span className="text-sm font-bold text-muted">/ {milestones.length} 枚</span>
            </p>
          </div>
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExportMemorialCard()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border-2 border-ink bg-stamp px-4 py-2 text-xs font-extrabold text-white shadow-btn transition duration-150 active:scale-[0.97] disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{exporting ? '生成中...' : '存纪念卡'}</span>
          </button>
        </div>

        <div className="mt-3.5 h-2.5 w-full overflow-hidden rounded-full bg-track">
          <div
            style={{ width: `${progressPct}%` }}
            className="h-full rounded-full bg-ink transition-all duration-500"
          />
        </div>

        <div className="mt-3.5 grid grid-cols-3 gap-1 rounded-inner border-2 border-ink bg-paper p-1">
          {(
            [
              ['all', `全部 (${milestones.length})`],
              ['unlocked', `已点亮 (${unlockedCount})`],
              ['locked', `待盖章 (${milestones.length - unlockedCount})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`min-h-[38px] rounded-[12px] text-xs font-extrabold transition duration-150 active:scale-[0.97] ${
                filter === key ? 'bg-ink text-white' : 'text-muted'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Group 1: Streak Journey */}
      {streakMilestones.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 bg-stamp" />
            <h3 className="inline-flex shrink-0 items-center gap-1.5 text-[20px] font-black leading-none text-ink">
              <Award className="h-4 w-4 text-stamp" />
              <span>连击征程</span>
            </h3>
            <div aria-hidden="true" className="h-[2px] flex-1 bg-ink" />
          </div>
          {renderMedalGrid(streakMilestones)}
        </section>
      )}

      {/* Group 2: Highlight Achievements */}
      {highlightMilestones.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 bg-stamp" />
            <h3 className="inline-flex shrink-0 items-center gap-1.5 text-[20px] font-black leading-none text-ink">
              <Sparkles className="h-4 w-4 text-stamp" />
              <span>拍卡高光</span>
            </h3>
            <div aria-hidden="true" className="h-[2px] flex-1 bg-ink" />
          </div>
          {renderMedalGrid(highlightMilestones)}
        </section>
      )}

      {streakMilestones.length === 0 && highlightMilestones.length === 0 && (
        <div className="rounded-meal border-[1.5px] border-line bg-ticket py-12 text-center text-xs font-medium text-muted">
          当前筛选下暂无勋章
        </div>
      )}

      {/* Medal Detail Showcase Modal */}
      {inspectMedal && (
        <div
          onClick={() => setInspectMedal(null)}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/40 px-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-xs rounded-ticket border-2 border-ink bg-ticket p-6 text-center shadow-ticket animate-[modal-slide-up_220ms_cubic-bezier(0.2,0.8,0.2,1)_both]"
          >
            <button
              type="button"
              onClick={() => setInspectMedal(null)}
              aria-label="关闭"
              className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full border-2 border-ink bg-ticket text-ink transition duration-150 active:scale-[0.97]"
            >
              <X className="h-4 w-4 stroke-[2.4]" />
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
            <p className="mt-2 text-xs text-muted">拖动 3D 旋转 · 轻点翻看背面铭文</p>

            <div className="mt-2.5 flex items-center justify-center gap-2">
              <span className="rounded-stamp border-[1.5px] border-stamp bg-ticket px-2 py-0.5 text-xs font-extrabold text-stamp">
                {inspectMedal.code}
              </span>
              <span className="rounded-full border-[1.5px] border-line bg-paper px-2.5 py-0.5 text-xs font-bold text-ink">
                {TIER_LABEL[inspectMedal.tier]}
              </span>
            </div>

            <h3 className="mt-2.5 text-[22px] font-black text-ink">{inspectMedal.title}</h3>
            <p className="mt-1 text-xs font-bold text-stamp">
              {inspectMedal.unlockedAt
                ? `解锁于 ${inspectMedal.unlockedAt} · ${inspectMedal.subtitle}`
                : `待盖章 · ${inspectMedal.subtitle}`}
            </p>
            <p className="mt-3 rounded-inner border-[1.5px] border-line bg-paper px-4 py-3 text-xs leading-relaxed text-ink">
              {inspectMedal.inscription}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
