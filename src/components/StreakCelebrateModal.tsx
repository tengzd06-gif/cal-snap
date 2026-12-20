import { Flame } from 'lucide-react';
import type { StreakMilestone } from '../lib/streak';
import { MedalBadge } from './MedalBadge';

interface StreakCelebrateModalProps {
  currentStreak: number;
  unlockedMilestone: StreakMilestone | null;
  onClose: () => void;
  onViewDetails: () => void;
}

export function StreakCelebrateModal({
  currentStreak,
  unlockedMilestone,
  onClose,
  onViewDetails,
}: StreakCelebrateModalProps) {
  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-ink/40 px-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xs rounded-ticket border-2 border-ink bg-ticket p-6 text-center shadow-ticket animate-[modal-slide-up_240ms_cubic-bezier(0.2,0.8,0.2,1)_both]"
      >
        <div className="flex flex-col items-center">
          {unlockedMilestone ? (
            <>
              <MedalBadge
                id={unlockedMilestone.id}
                unlocked
                size="lg"
                interactive3D
                flippable
                code={unlockedMilestone.code}
                title={unlockedMilestone.title}
                inscription={unlockedMilestone.inscription}
                unlockedAt={unlockedMilestone.unlockedAt}
              />
              <p className="mt-2 text-xs text-muted">拖动 3D 旋转 · 轻点翻看背面铭文</p>
            </>
          ) : (
            <div className="flex h-16 w-16 rotate-[4deg] items-center justify-center rounded-inner border-2 border-ink bg-stamp text-white shadow-btn">
              <Flame className="h-8 w-8 fill-white/25" />
            </div>
          )}
        </div>

        <span className="mt-4 inline-block rotate-[4deg] rounded-stamp border-2 border-stamp bg-ticket px-2.5 py-0.5 text-xs font-extrabold tracking-widest text-stamp">
          {unlockedMilestone ? '解锁新勋章' : '今日已盖章'}
        </span>

        <h3 className="mt-2 text-[24px] font-black tracking-tight text-ink">
          {unlockedMilestone
            ? unlockedMilestone.title
            : `连续打卡第 ${currentStreak} 天`}
        </h3>

        <p className="mt-2 text-xs leading-relaxed text-muted">
          {unlockedMilestone
            ? `已为你刻下今天印记（${unlockedMilestone.unlockedAt ?? ''}），继续保持！`
            : '今天的第一份坚持已入账，每一克认真记录都在算数。'}
        </p>

        <div className="mt-5 flex gap-2.5">
          <button
            type="button"
            onClick={onViewDetails}
            className="min-h-[44px] flex-1 rounded-full border-2 border-ink bg-ticket py-2.5 text-xs font-bold text-ink transition duration-150 active:scale-[0.97]"
          >
            看勋章墙
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] flex-1 rounded-full border-2 border-ink bg-stamp py-2.5 text-xs font-extrabold text-white shadow-btn transition duration-150 active:scale-[0.97]"
          >
            太棒了
          </button>
        </div>
      </div>
    </div>
  );
}
