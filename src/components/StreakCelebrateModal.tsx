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
      className="fixed inset-0 z-[90] flex items-center justify-center bg-stone-950/25 px-6 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xs rounded-[28px] bg-[#F7F5F0] p-6 text-center shadow-2xl animate-[splash-rise_320ms_cubic-bezier(0.2,0.8,0.2,1)_both]"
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
              <p className="mt-1.5 text-[10px] text-stone-400">拖动 3D 旋转 · 轻点翻看背面铭文</p>
            </>
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-[#D97745] to-[#E99566] text-white shadow-sm">
              <Flame className="h-8 w-8 fill-white/25" />
            </div>
          )}
        </div>

        <p className="mt-4 text-[11px] font-semibold tracking-widest text-[#D97745] uppercase">
          {unlockedMilestone ? '解锁新里程碑' : '今日已点亮'}
        </p>

        <h3 className="mt-1 text-2xl font-bold tracking-tight text-stone-900">
          {unlockedMilestone
            ? unlockedMilestone.title
            : `连续打卡第 ${currentStreak} 天`}
        </h3>

        <p className="mt-2 text-xs leading-relaxed text-stone-500">
          {unlockedMilestone
            ? `已为你刻下今天印记（${unlockedMilestone.unlockedAt ?? ''}），继续保持这份自律！`
            : '今天的第一份坚持已入账，每一克认真记录都在算数。'}
        </p>

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onViewDetails}
            className="flex-1 rounded-2xl bg-white py-2.5 text-xs font-semibold text-[#234E3E] shadow-xs transition active:scale-95"
          >
            看勋章墙
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-2xl bg-[#234E3E] py-2.5 text-xs font-semibold text-white transition active:scale-95"
          >
            太棒了
          </button>
        </div>
      </div>
    </div>
  );
}
