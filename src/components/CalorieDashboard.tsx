import type { MacroTargets } from '../types';

interface CalorieDashboardProps {
  targets: MacroTargets;
  totalIntake: number;
  totalBurn: number;
  totalCarbs: number;
  totalProtein: number;
  totalFat: number;
  totalFiber: number;
  totalSodium: number;
  totalPotassium: number;
}

interface MacroColumnProps {
  label: string;
  current: number;
  target: number;
  accentText: string;
  barColor: string;
}

function MacroColumn({
  label,
  current,
  target,
  accentText,
  barColor,
}: MacroColumnProps) {
  const pct = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
  const isOver = target > 0 && current > target;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className={`font-semibold ${accentText}`}>{label}</span>
        <span className="tabular-nums text-stone-400">{pct}%</span>
      </div>
      <div className="flex items-baseline gap-0.5 tabular-nums">
        <span
          className={`text-base font-bold tracking-tight ${
            isOver ? 'text-[#C85A32]' : 'text-stone-900'
          }`}
        >
          {Math.round(current)}
        </span>
        <span className="text-[11px] font-normal text-stone-400">/{target}g</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1EFE9]">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            isOver ? 'bg-[#C85A32]' : barColor
          }`}
          style={{ width: `${pct}%` }}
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
  totalFiber,
  totalSodium,
  totalPotassium,
}: CalorieDashboardProps) {
  const netCalories = totalIntake - totalBurn;
  const remaining = targets.calories - netCalories;
  const isOver = remaining < 0;

  const fiberTarget = targets.fiber ?? 25;
  const sodiumTarget = targets.sodiumMg ?? 2000;
  const potassiumTarget = targets.potassiumMg ?? 2000;
  const isSodiumOver = totalSodium > sodiumTarget;

  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const arcLength = circumference * (240 / 360);
  const progress =
    targets.calories > 0 ? Math.min(1, Math.max(0, netCalories / targets.calories)) : 0;
  const activeLength = arcLength * progress;

  return (
    <section className="rounded-[28px] bg-white px-5 pt-4 pb-5 shadow-[0_2px_20px_rgba(35,40,32,0.04)]">
      {/* 240° Open Gauge Arc */}
      <div className="flex flex-col items-center">
        <div className="relative flex w-full max-w-[240px] flex-col items-center">
          <svg className="h-[148px] w-[216px]" viewBox="0 0 220 154">
            <defs>
              <linearGradient id="dawnArcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={isOver ? '#D97745' : '#234E3E'} />
                <stop offset="100%" stopColor={isOver ? '#C85A32' : '#4A7C66'} />
              </linearGradient>
            </defs>
            <circle
              cx="110"
              cy="102"
              r={radius}
              fill="none"
              stroke="#ECE9E0"
              strokeWidth="8.5"
              strokeLinecap="round"
              strokeDasharray={`${arcLength} ${circumference}`}
              transform="rotate(150 110 102)"
            />
            {progress > 0 && (
              <circle
                cx="110"
                cy="102"
                r={radius}
                fill="none"
                stroke="url(#dawnArcGrad)"
                strokeWidth="8.5"
                strokeLinecap="round"
                strokeDasharray={`${activeLength} ${circumference}`}
                transform="rotate(150 110 102)"
                className="transition-all duration-500"
              />
            )}
          </svg>

          <div className="pointer-events-none absolute top-11 inset-x-0 flex flex-col items-center text-center">
            <span className="text-[11px] font-medium text-stone-400">
              {isOver ? '今日已略超' : '今日剩余额度'}
            </span>
            <span
              className={`mt-0.5 text-[40px] font-bold tracking-tight tabular-nums leading-none ${
                isOver ? 'text-[#C85A32]' : 'text-stone-900'
              }`}
            >
              {Math.abs(Math.round(remaining))}
            </span>
            <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-stone-400">
              kcal
            </span>
          </div>

          <div className="-mt-2 flex items-center gap-3 rounded-full bg-[#F7F5F0] px-4 py-1.5 text-[11px] text-stone-500 tabular-nums">
            <span>
              摄入 <strong className="font-semibold text-stone-900">{Math.round(totalIntake)}</strong>
            </span>
            <span className="text-stone-300">·</span>
            <span>
              消耗 <strong className="font-semibold text-[#5B8291]">{Math.round(totalBurn)}</strong>
            </span>
            <span className="text-stone-300">·</span>
            <span>
              目标 <strong className="font-semibold text-stone-700">{targets.calories}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* 3 Morandi Macro Columns */}
      <div className="mt-5 grid grid-cols-3 gap-4 border-t border-[#F1EFE9] pt-4">
        <MacroColumn
          label="碳水"
          current={totalCarbs}
          target={targets.carbs}
          accentText="text-[#5B8291]"
          barColor="bg-[#5B8291]"
        />
        <MacroColumn
          label="蛋白"
          current={totalProtein}
          target={targets.protein}
          accentText="text-[#234E3E]"
          barColor="bg-[#234E3E]"
        />
        <MacroColumn
          label="脂肪"
          current={totalFat}
          target={targets.fat}
          accentText="text-[#D97745]"
          barColor="bg-[#D97745]"
        />
      </div>

      {/* Lightweight Micronutrient Strip */}
      <div className="mt-3.5 border-t border-[#F1EFE9] pt-3">
        <div className="flex items-center justify-between text-[11px] text-stone-500 tabular-nums">
          <span className={isSodiumOver ? 'font-semibold text-[#C85A32]' : ''}>
            钠 {Math.round(totalSodium)}/{sodiumTarget}mg
          </span>
          <span>
            钾 {Math.round(totalPotassium)}/{potassiumTarget}mg
          </span>
          <span>
            纤维 {Math.round(totalFiber)}/{fiberTarget}g
          </span>
        </div>
        {isSodiumOver && (
          <p className="mt-1.5 text-center text-[10px] font-medium text-[#C85A32]">
            今日钠摄入偏高，记得多喝水或吃些蔬果补钾
          </p>
        )}
      </div>
    </section>
  );
}
