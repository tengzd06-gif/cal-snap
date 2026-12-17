import type { MacroTargets } from '../types';

interface CalorieDashboardProps {
  targets: MacroTargets;
  totalIntake: number;
  totalBurn: number;
  totalCarbs: number;
  totalProtein: number;
  totalFat: number;
}

interface MacroBarProps {
  label: string;
  current: number;
  target: number;
  barColor: string;
}

function MacroBar({ label, current, target, barColor }: MacroBarProps) {
  const pct = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
  const isOver = target > 0 && current > target;

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between text-xs">
        <span className="text-zinc-400">{label}</span>
        <span className={isOver ? 'font-semibold text-amber-400' : 'font-medium text-zinc-200'}>
          {Math.round(current)}
          <span className="text-zinc-500"> / {target}g</span>
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            isOver ? 'bg-amber-400' : barColor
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

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const progress =
    targets.calories > 0 ? Math.min(1, Math.max(0, netCalories / targets.calories)) : 0;
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <section className="rounded-3xl border border-zinc-800/80 bg-zinc-900/60 p-5">
      <div className="flex items-center gap-5">
        {/* Calorie Ring */}
        <div className="relative flex h-32 w-32 shrink-0 items-center justify-center">
          <svg className="h-32 w-32 -rotate-90" viewBox="0 0 132 132">
            <circle
              cx="66"
              cy="66"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="10"
              className="text-zinc-800"
            />
            <circle
              cx="66"
              cy="66"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className={`transition-all duration-500 ${
                isOver ? 'text-rose-400' : 'text-emerald-400'
              }`}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[11px] text-zinc-400">
              {isOver ? '已超出' : '还可以吃'}
            </span>
            <span
              className={`text-2xl font-bold tracking-tight ${
                isOver ? 'text-rose-400' : 'text-zinc-50'
              }`}
            >
              {Math.abs(Math.round(remaining))}
            </span>
            <span className="text-[10px] text-zinc-500">kcal</span>
          </div>
        </div>

        {/* Intake / Burn / Net Breakdown */}
        <div className="flex-1 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-zinc-400">目标预算</span>
            <span className="font-semibold text-zinc-100">{targets.calories} kcal</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-zinc-400">饮食摄入</span>
            <span className="font-semibold text-zinc-100">+{Math.round(totalIntake)} kcal</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-zinc-400">运动消耗</span>
            <span className="font-semibold text-cyan-400">-{Math.round(totalBurn)} kcal</span>
          </div>
          <div className="border-t border-zinc-800/80 pt-2 flex items-center justify-between">
            <span className="text-zinc-400">净摄入</span>
            <span className="font-semibold text-emerald-400">{Math.round(netCalories)} kcal</span>
          </div>
        </div>
      </div>

      {/* 3 Macro Bars */}
      <div className="mt-5 grid grid-cols-3 gap-3 border-t border-zinc-800/80 pt-4">
        <MacroBar
          label="碳水"
          current={totalCarbs}
          target={targets.carbs}
          barColor="bg-sky-400"
        />
        <MacroBar
          label="蛋白"
          current={totalProtein}
          target={targets.protein}
          barColor="bg-emerald-400"
        />
        <MacroBar
          label="脂肪"
          current={totalFat}
          target={targets.fat}
          barColor="bg-amber-400"
        />
      </div>
    </section>
  );
}
