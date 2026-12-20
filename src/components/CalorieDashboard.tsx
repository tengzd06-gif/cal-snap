import { useEffect, useRef, useState } from 'react';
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

function formatKcalHero(val: number): string {
  const rounded = Math.abs(val) % 1 === 0 ? Math.round(val) : Math.round(val * 10) / 10;
  return rounded.toLocaleString('en-US', {
    maximumFractionDigits: rounded % 1 === 0 ? 0 : 1,
  });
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
      <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
        <span aria-hidden="true" className={`h-2 w-2 rounded-full ${dotClass}`} />
        <span>{label}</span>
      </div>
      <div className="mt-1.5 flex items-baseline gap-1 tabular-nums">
        <span
          className={`text-[19px] font-black leading-none tracking-tight ${
            isOver ? 'text-stamp' : 'text-ink'
          }`}
        >
          {formatNum(current)}
        </span>
        <span className="text-xs font-medium text-muted">/{target}g</span>
      </div>
      <div className="mt-2 h-[5px] w-full overflow-hidden rounded-full bg-track">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            isOver ? 'bg-stamp' : barClass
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
      className="relative block w-full cursor-pointer rounded-ticket border-2 border-ink bg-ticket text-left text-ink shadow-ticket transition duration-150 active:scale-[0.985]"
    >
      {/* Upper ticket */}
      <div className="px-5 pt-4 pb-4">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-block rounded-full bg-stamp px-3 py-1 text-xs font-extrabold tracking-wide text-white">
            {isOver ? '已超' : '还能吃'}
          </span>

          <span className="text-xs font-medium tabular-nums text-muted">
            {isSodiumOver ? (
              <span className="font-bold text-stamp">高钠 · </span>
            ) : null}
            目标 {targets.calories.toLocaleString('en-US')} kcal · 饮水 {waterMl}ml
          </span>
        </div>

        {/* Hero Number */}
        <div className="mt-4 flex items-baseline gap-2 tabular-nums">
          <span
            className={`text-[64px] font-black leading-[0.92] tracking-tight sm:text-[72px] ${
              isOver ? 'text-stamp' : 'text-ink'
            }`}
          >
            {formatKcalHero(displayRemaining)}
          </span>
          <span className="text-[16px] font-bold text-muted">
            {isOver ? 'kcal 超标' : 'kcal'}
          </span>
        </div>

        {isOver && (
          <p className="mt-1.5 text-xs font-bold text-stamp tabular-nums">
            已超 {formatNum(Math.abs(remaining))} kcal
          </p>
        )}

        {/* 12px Energy Bar */}
        <div className="mt-4 space-y-2.5">
          <div className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-track">
            {netPct > 0 && (
              <div
                style={{ width: `${netPct}%` }}
                className={`h-full transition-all duration-500 ${
                  isOver ? 'bg-stamp' : 'bg-ink'
                }`}
              />
            )}
            {burnBonusPct > 0 && (
              <div
                style={{ width: `${burnBonusPct}%` }}
                title="运动抵扣额度"
                className="h-full bg-stamp transition-all duration-500"
              />
            )}
          </div>

          <div className="flex items-center justify-between text-xs tabular-nums text-muted">
            <span>
              已摄入 <strong className="font-bold text-ink">{formatNum(totalIntake)}</strong>
            </span>
            <span>
              运动抵扣 <strong className="font-bold text-ink">{formatNum(totalBurn)}</strong>
            </span>
            <span>
              净摄入 <strong className="font-bold text-ink">{formatNum(netCalories)}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Perforated dashed divider + semicircular notches */}
      <div className="relative flex items-center py-0.5">
        <span
          aria-hidden="true"
          className="absolute -left-[11px] h-5 w-5 rounded-full border-2 border-ink bg-paper"
        />
        <div className="mx-3 flex-1 border-t-2 border-dashed border-dash" />
        <span
          aria-hidden="true"
          className="absolute -right-[11px] h-5 w-5 rounded-full border-2 border-ink bg-paper"
        />
      </div>

      {/* Lower ticket: Macros */}
      <div className="grid grid-cols-3 gap-4 px-5 pt-3.5 pb-4">
        <MacroSlot
          label="碳水"
          current={totalCarbs}
          target={targets.carbs}
          dotClass="bg-yolk"
          barClass="bg-yolk"
        />
        <MacroSlot
          label="蛋白"
          current={totalProtein}
          target={targets.protein}
          dotClass="bg-protein"
          barClass="bg-protein"
        />
        <MacroSlot
          label="脂肪"
          current={totalFat}
          target={targets.fat}
          dotClass="bg-fat"
          barClass="bg-fat"
        />
      </div>
    </div>
  );
}
