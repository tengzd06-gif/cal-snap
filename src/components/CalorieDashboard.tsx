import { useEffect, useRef, useState } from 'react';
import { ChevronRight, Droplets } from 'lucide-react';
import { formatNum } from '../lib/nutrition';
import type { MacroTargets } from '../types';

interface CalorieDashboardProps {
  targets: MacroTargets;
  totalIntake: number;
  totalBurn: number;
  totalCarbs: number;
  totalProtein: number;
  totalFat: number;
  totalSodium: number;
  waterMl: number;
  onOpenDetail: () => void;
  onQuickDrink: () => void;
}

function useAnimatedNumber(target: number, durationMs = 420): number {
  const [display, setDisplay] = useState(target);
  const fromRef = useRef(target);

  useEffect(() => {
    const startVal = fromRef.current;
    if (startVal === target) {
      setDisplay(target);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      fromRef.current = target;
      setDisplay(target);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = startVal + (target - startVal) * eased;
      setDisplay(next);

      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        fromRef.current = target;
        setDisplay(target);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  return display;
}

interface MacroSlotProps {
  label: string;
  current: number;
  target: number;
  dotClass: string;
  barClass: string;
}

function MacroSlot({ label, current, target, dotClass, barClass }: MacroSlotProps) {
  const rawPct = target > 0 ? Math.round((current / target) * 100) : 0;
  const barPct = Math.min(100, rawPct);
  const isOver = target > 0 && current > target;

  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 font-medium text-white/80">
          <span aria-hidden="true" className={`h-2 w-2 rounded-full ${dotClass}`} />
          <span>{label}</span>
        </span>
        <span
          className={`tabular-nums ${
            isOver ? 'font-bold text-caramel' : 'font-medium text-white/60'
          }`}
        >
          {rawPct}%
        </span>
      </div>
      <div className="mt-1.5 flex items-baseline gap-0.5 tabular-nums">
        <span
          className={`text-[18px] font-bold leading-none tracking-tight ${
            isOver ? 'text-caramel' : 'text-white'
          }`}
        >
          {formatNum(current)}
        </span>
        <span className="text-xs text-white/60">/{target}g</span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            isOver ? 'bg-caramel' : barClass
          }`}
          style={{ width: `${barPct}%` }}
        />
      </div>
    </div>
  );
}

export function CalorieDashboard({
  targets,
  totalIntake,
  totalBurn,
  totalCarbs,
  totalProtein,
  totalFat,
  totalSodium,
  waterMl,
  onOpenDetail,
  onQuickDrink,
}: CalorieDashboardProps) {
  const netCalories = totalIntake - totalBurn;
  const remaining = targets.calories - netCalories;
  const isOver = remaining < 0;

  const animatedAbsRemaining = useAnimatedNumber(Math.abs(remaining));
  const displayRemaining =
    Math.abs(remaining) % 1 === 0
      ? Math.round(animatedAbsRemaining)
      : Math.round(animatedAbsRemaining * 10) / 10;

  const sodiumTarget = targets.sodiumMg ?? 2000;
  const isSodiumOver = totalSodium > sodiumTarget;

  const denom = Math.max(1, targets.calories);
  const netPct = Math.min(100, Math.max(0, (netCalories / denom) * 100));
  const burnBonusPct =
    totalBurn > 0 ? Math.min(100 - netPct, (totalBurn / denom) * 100) : 0;
  const displayPct = targets.calories > 0 ? Math.round((netCalories / denom) * 100) : 0;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpenDetail}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenDetail();
        }
      }}
      aria-label="查看微营养与饮水详情"
      className="relative block w-full cursor-pointer overflow-hidden rounded-card bg-gradient-to-b from-pine to-pine-deep text-left text-white shadow-card transition duration-150 active:scale-[0.985]"
    >
      {/* Upper ticket: Hero remaining calories */}
      <div className="px-5 pt-4 pb-5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1 font-medium text-white/80">
            {isSodiumOver && (
              <span aria-hidden="true" className="mr-0.5 h-1.5 w-1.5 rounded-full bg-caramel" />
            )}
            <span>{isSodiumOver ? '高钠提醒 · 建议补水' : '微营养与饮水'}</span>
            <ChevronRight className="h-3.5 w-3.5 text-white/50" />
          </span>

          <div className="inline-flex items-center overflow-hidden rounded-full border border-white/20 bg-white/10">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold tabular-nums text-white">
              <Droplets className="h-3.5 w-3.5 text-white/75" />
              <span>{waterMl}ml</span>
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onQuickDrink();
              }}
              className="border-l border-white/20 bg-white/15 px-2.5 py-1 text-xs font-bold text-white transition duration-150 active:bg-white/25"
            >
              +250
            </button>
          </div>
        </div>

        {/* Poster Hero Number */}
        <div className="mt-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-block rounded-full bg-caramel px-2.5 py-0.5 text-xs font-bold tracking-wide text-white">
                {isOver ? '已超' : '还能吃'}
              </span>
              {isOver && (
                <span className="text-xs font-medium text-white/75 tabular-nums">
                  已超 {formatNum(Math.abs(remaining))} kcal
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2 tabular-nums">
              <span className="inline-block rounded-full bg-white/12 px-2.5 py-0.5 text-xs font-semibold text-white">
                已用 {displayPct}%
              </span>
              <span className="text-xs text-white/70">
                目标 <strong className="font-semibold text-white">{targets.calories}</strong>
              </span>
            </div>
          </div>

          <div className="mt-2.5 flex items-baseline gap-2 tabular-nums">
            <span
              className={`text-[64px] font-extrabold leading-[0.95] tracking-tight ${
                isOver ? 'text-caramel' : 'text-white'
              }`}
            >
              {formatNum(displayRemaining)}
            </span>
            <span className="text-sm font-semibold uppercase tracking-wider text-white/70">
              kcal
            </span>
          </div>
        </div>

        {/* Segmented Energy Bar (white + caramel) */}
        <div className="mt-5 space-y-2">
          <div className="flex h-2.5 w-full gap-1 overflow-hidden rounded-full bg-white/15 p-0.5">
            {netPct > 0 && (
              <div
                style={{ width: `${netPct}%` }}
                className={`h-full rounded-full transition-all duration-500 ${
                  isOver ? 'bg-caramel' : 'bg-white'
                }`}
              />
            )}
            {burnBonusPct > 0 && (
              <div
                style={{ width: `${burnBonusPct}%` }}
                title="运动抵扣额度"
                className="h-full rounded-full bg-caramel transition-all duration-500"
              />
            )}
          </div>

          <div className="flex items-center justify-between text-xs text-white/75 tabular-nums">
            <span>
              摄入 <strong className="font-semibold text-white">{formatNum(totalIntake)}</strong>
            </span>
            <span>
              运动 <strong className="font-semibold text-white">{formatNum(totalBurn)}</strong>
            </span>
            <span>
              净摄入 <strong className="font-semibold text-white">{formatNum(netCalories)}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Ticket perforation divider */}
      <div className="relative flex items-center">
        <span
          aria-hidden="true"
          className="h-4 w-2 rounded-r-full bg-paper"
        />
        <div className="flex-1 border-t border-dashed border-white/25" />
        <span
          aria-hidden="true"
          className="h-4 w-2 rounded-l-full bg-paper"
        />
      </div>

      {/* Lower ticket: Macros */}
      <div className="grid grid-cols-3 gap-4 px-5 pt-3.5 pb-4">
        <MacroSlot
          label="碳水"
          current={totalCarbs}
          target={targets.carbs}
          dotClass="bg-carbs"
          barClass="bg-carbs"
        />
        <MacroSlot
          label="蛋白"
          current={totalProtein}
          target={targets.protein}
          dotClass="bg-white"
          barClass="bg-white"
        />
        <MacroSlot
          label="脂肪"
          current={totalFat}
          target={targets.fat}
          dotClass="bg-[#8BB2C2]"
          barClass="bg-[#8BB2C2]"
        />
      </div>
    </div>
  );
}
