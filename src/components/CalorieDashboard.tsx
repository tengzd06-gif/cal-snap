import type { MacroTargets } from '../types';

interface CalorieDashboardProps {
  targets: MacroTargets;
  totalIntake: number;
  totalBurn: number;
  totalCarbs: number;
  totalProtein: number;
  totalFat: number;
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
        <span className="tabular-nums text-zinc-400">{pct}%</span>
      </div>
      <div className="flex items-baseline gap-0.5 tabular-nums">
        <span
          className={`text-base font-bold tracking-tight ${
            isOver ? 'text-rose-500' : 'text-zinc-900'
          }`}
        >
          {Math.round(current)}
        </span>
        <span className="text-[11px] font-normal text-zinc-400">/{target}g</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            isOver ? 'bg-rose-500' : barColor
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
}: CalorieDashboardProps) {
  const netCalories = totalIntake - totalBurn;
  const remaining = targets.calories - netCalories;
  const isOver = remaining < 0;

  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const arcLength = circumference * (240 / 360);
  const progress =
    targets.calories > 0 ? Math.min(1, Math.max(0, netCalories / targets.calories)) : 0;
  const activeLength = arcLength * progress;

  return (
    <section className="rounded-[24px] bg-white px-5 pt-4 pb-5">
      {/* 240° Open Gauge Arc */}
      <div className="flex flex-col items-center">
        <div className="relative flex w-full max-w-[240px] flex-col items-center">
          <svg className="h-[148px] w-[216px]" viewBox="0 0 220 154">
            <circle
              cx="110"
              cy="102"
              r={radius}
              fill="none"
              stroke="#E4E4E7"
              strokeWidth="9"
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
                stroke={isOver ? '#FF3B30' : '#34C759'}
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={`${activeLength} ${circumference}`}
                transform="rotate(150 110 102)"
                className="transition-all duration-500"
              />
            )}
          </svg>

          <div className="pointer-events-none absolute top-11 inset-x-0 flex flex-col items-center text-center">
            <span className="text-[11px] font-medium text-zinc-400">
              {isOver ? '已超出预算' : '今日还可摄入'}
            </span>
            <span
              className={`mt-0.5 text-[40px] font-bold tracking-tight tabular-nums leading-none ${
                isOver ? 'text-rose-500' : 'text-zinc-900'
              }`}
            >
              {Math.abs(Math.round(remaining))}
            </span>
            <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-400">
              kcal
            </span>
          </div>

          <div className="-mt-2 flex items-center gap-3 rounded-full bg-[#F2F2F7] px-4 py-1.5 text-[11px] text-zinc-500 tabular-nums">
            <span>
              摄入 <strong className="font-semibold text-zinc-900">{Math.round(totalIntake)}</strong>
            </span>
            <span className="text-zinc-300">·</span>
            <span>
              消耗 <strong className="font-semibold text-cyan-600">{Math.round(totalBurn)}</strong>
            </span>
            <span className="text-zinc-300">·</span>
            <span>
              目标 <strong className="font-semibold text-zinc-700">{targets.calories}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* 3 Clean Macro Columns */}
      <div className="mt-5 grid grid-cols-3 gap-4 border-t border-zinc-100 pt-4">
        <MacroColumn
          label="碳水"
          current={totalCarbs}
          target={targets.carbs}
          accentText="text-[#007AFF]"
          barColor="bg-[#007AFF]"
        />
        <MacroColumn
          label="蛋白"
          current={totalProtein}
          target={targets.protein}
          accentText="text-[#AF52DE]"
          barColor="bg-[#AF52DE]"
        />
        <MacroColumn
          label="脂肪"
          current={totalFat}
          target={targets.fat}
          accentText="text-[#FF9500]"
          barColor="bg-[#FF9500]"
        />
      </div>
    </section>
  );
}
