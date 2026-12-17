import type { MacroTargets } from '../types';

interface CalorieDashboardProps {
  targets: MacroTargets;
  totalIntake: number;
  totalBurn: number;
  totalCarbs: number;
  totalProtein: number;
  totalFat: number;
}

interface MacroCardProps {
  label: string;
  current: number;
  target: number;
  accentText: string;
  barColor: string;
  bgTint: string;
}

function MacroCard({
  label,
  current,
  target,
  accentText,
  barColor,
  bgTint,
}: MacroCardProps) {
  const pct = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
  const isOver = target > 0 && current > target;

  return (
    <div className={`rounded-2xl border border-zinc-800/70 ${bgTint} p-2.5`}>
      <div className="flex items-center justify-between text-[11px]">
        <span className={`font-medium ${accentText}`}>{label}</span>
        <span className="tabular-nums text-zinc-500">{pct}%</span>
      </div>
      <div className="mt-1 flex items-baseline gap-0.5 tabular-nums">
        <span
          className={`text-base font-bold tracking-tight ${
            isOver ? 'text-rose-400' : 'text-zinc-50'
          }`}
        >
          {Math.round(current)}
        </span>
        <span className="text-[11px] font-normal text-zinc-500">/{target}g</span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800/90">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            isOver ? 'bg-rose-400' : barColor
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
    <section className="rounded-3xl border border-zinc-800/90 bg-gradient-to-br from-zinc-900/90 via-zinc-900/70 to-zinc-950/90 p-5 shadow-2xl shadow-black/40 backdrop-blur-md">
      <div className="flex items-center gap-5">
        {/* Calorie Ring */}
        <div className="relative flex h-32 w-32 shrink-0 items-center justify-center">
          <svg className="h-32 w-32 -rotate-90 drop-shadow-[0_0_12px_rgba(16,185,129,0.12)]" viewBox="0 0 132 132">
            <circle
              cx="66"
              cy="66"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="10"
              className="text-zinc-800/90"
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
            <span className="text-[11px] font-medium tracking-wide text-zinc-400">
              {isOver ? '已超出' : '还可以吃'}
            </span>
            <span
              className={`text-3xl font-bold tracking-tight tabular-nums leading-none mt-0.5 ${
                isOver ? 'text-rose-400' : 'text-zinc-50'
              }`}
            >
              {Math.abs(Math.round(remaining))}
            </span>
            <span className="mt-1 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
              kcal
            </span>
          </div>
        </div>

        {/* Intake / Burn / Net Breakdown */}
        <div className="flex-1 space-y-2.5 text-xs">
          <div className="flex items-baseline justify-between">
            <span className="text-zinc-400">目标预算</span>
            <span className="font-semibold tabular-nums text-zinc-100">
              {targets.calories} <span className="text-[10px] font-normal text-zinc-500">kcal</span>
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-zinc-400">饮食摄入</span>
            <span className="font-semibold tabular-nums text-zinc-100">
              +{Math.round(totalIntake)}{' '}
              <span className="text-[10px] font-normal text-zinc-500">kcal</span>
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-zinc-400">运动消耗</span>
            <span className="font-semibold tabular-nums text-cyan-400">
              -{Math.round(totalBurn)}{' '}
              <span className="text-[10px] font-normal text-cyan-400/60">kcal</span>
            </span>
          </div>
          <div className="flex items-baseline justify-between border-t border-zinc-800/80 pt-2">
            <span className="text-zinc-400">净摄入</span>
            <span className="font-bold tabular-nums text-emerald-400">
              {Math.round(netCalories)}{' '}
              <span className="text-[10px] font-normal text-emerald-400/70">kcal</span>
            </span>
          </div>
        </div>
      </div>

      {/* 3 Independent Macro Progress Cards */}
      <div className="mt-5 grid grid-cols-3 gap-2.5 border-t border-zinc-800/80 pt-4">
        <MacroCard
          label="碳水"
          current={totalCarbs}
          target={targets.carbs}
          accentText="text-sky-400"
          barColor="bg-sky-400"
          bgTint="bg-sky-500/[0.04]"
        />
        <MacroCard
          label="蛋白"
          current={totalProtein}
          target={targets.protein}
          accentText="text-violet-400"
          barColor="bg-violet-400"
          bgTint="bg-violet-500/[0.04]"
        />
        <MacroCard
          label="脂肪"
          current={totalFat}
          target={targets.fat}
          accentText="text-amber-400"
          barColor="bg-amber-400"
          bgTint="bg-amber-500/[0.04]"
        />
      </div>
    </section>
  );
}
