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

interface MacroSlotProps {
  label: string;
  current: number;
  target: number;
}

function MacroSlot({ label, current, target }: MacroSlotProps) {
  const rawPct = target > 0 ? Math.round((current / target) * 100) : 0;
  const barPct = Math.min(100, rawPct);
  const isOver = target > 0 && current > target;

  return (
    <div className="rounded-2xl border border-[#EFEFF4] bg-[#F5F5F7] px-3 py-2.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-medium text-stone-500">{label}</span>
        <span
          className={`tabular-nums ${
            isOver ? 'font-bold text-[#C85A32]' : 'font-medium text-stone-400'
          }`}
        >
          {rawPct}%
        </span>
      </div>
      <div className="mt-1 flex items-baseline gap-0.5 tabular-nums">
        <span
          className={`text-[17px] font-bold tracking-tight ${
            isOver ? 'text-[#C85A32]' : 'text-stone-900'
          }`}
        >
          {formatNum(current)}
        </span>
        <span className="text-[11px] text-stone-400">/{target}g</span>
      </div>
      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-[4px] bg-[#E5E5EA]">
        <div
          className={`h-full rounded-[4px] transition-all duration-300 ${
            isOver ? 'bg-[#C85A32]' : 'bg-stone-800'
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
      className="relative block w-full cursor-pointer rounded-[26px] border border-[#E5E5EA] bg-white px-5 pt-4 pb-4 text-left shadow-[0_4px_20px_rgba(0,0,0,0.035)] transition active:scale-[0.992]"
    >
      {/* Top Row: Monochrome detail link + Clean neutral water control */}
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="inline-flex items-center gap-1 font-medium text-stone-500">
          {isSodiumOver && (
            <span aria-hidden="true" className="mr-0.5 h-1.5 w-1.5 rounded-full bg-[#D97745]" />
          )}
          <span>{isSodiumOver ? '高钠提醒 · 建议补水' : '微营养与饮水'}</span>
          <ChevronRight className="h-3.5 w-3.5 text-stone-300" />
        </span>

        <div className="inline-flex items-center overflow-hidden rounded-xl border border-[#E5E5EA] bg-[#F5F5F7]">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-stone-700">
            <Droplets className="h-3 w-3 text-stone-400" />
            <span>{waterMl}ml</span>
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickDrink();
            }}
            className="border-l border-[#E5E5EA] bg-white px-2 py-1 text-[10px] font-bold text-stone-700 transition active:bg-stone-100"
          >
            +250
          </button>
        </div>
      </div>

      {/* Editorial Hero Number + Subtle Target */}
      <div className="mt-3.5 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-stone-400">
            {isOver ? '今日已超出预算' : '今日剩余热量'}
          </p>
          <div className="mt-0.5 flex items-baseline gap-1.5 tabular-nums">
            <span
              className={`text-[44px] font-bold tracking-tight leading-none ${
                isOver ? 'text-[#C85A32]' : 'text-stone-900'
              }`}
            >
              {formatNum(Math.abs(remaining))}
            </span>
            <span className="text-xs font-bold uppercase tracking-widest text-stone-400">
              kcal
            </span>
          </div>
        </div>

        <div className="text-right tabular-nums">
          <span
            className={`inline-block rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
              isOver
                ? 'bg-[#FDF1EC] text-[#C85A32]'
                : 'bg-[#F5F5F7] text-stone-700'
            }`}
          >
            已用 {displayPct}%
          </span>
          <p className="mt-1.5 text-[11px] text-stone-400">
            目标 <strong className="font-semibold text-stone-700">{targets.calories}</strong>
          </p>
        </div>
      </div>

      {/* Single Accent Focal Point: Main Calorie Energy Bar */}
      <div className="mt-3.5 space-y-2">
        <div className="flex h-3 w-full gap-0.5 overflow-hidden rounded-lg bg-[#E5E5EA] p-0.5">
          {netPct > 0 && (
            <div
              style={{ width: `${netPct}%` }}
              className={`h-full rounded-[6px] transition-all duration-500 ${
                isOver
                  ? 'bg-gradient-to-r from-[#E07A48] to-[#C85A32]'
                  : 'bg-gradient-to-r from-[#234E3E] to-[#3B7C64]'
              }`}
            />
          )}
          {burnBonusPct > 0 && (
            <div
              style={{ width: `${burnBonusPct}%` }}
              title="运动抵扣额度"
              className="h-full rounded-[6px] bg-stone-400/45 transition-all duration-500"
            />
          )}
        </div>

        <div className="flex items-center justify-between text-[11px] text-stone-400 tabular-nums">
          <span>
            饮食摄入 <strong className="font-semibold text-stone-800">{formatNum(totalIntake)}</strong>
          </span>
          <span>
            运动消耗 <strong className="font-semibold text-stone-800">{formatNum(totalBurn)}</strong>
          </span>
          <span>
            净摄入 <strong className="font-semibold text-stone-800">{formatNum(netCalories)}</strong>
          </span>
        </div>
      </div>

      {/* Monochrome Macro Grid (only warns in orange if over target) */}
      <div className="mt-4 grid grid-cols-3 gap-2.5">
        <MacroSlot label="碳水" current={totalCarbs} target={targets.carbs} />
        <MacroSlot label="蛋白" current={totalProtein} target={targets.protein} />
        <MacroSlot label="脂肪" current={totalFat} target={targets.fat} />
      </div>
    </div>
  );
}
