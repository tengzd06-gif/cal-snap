import { Flame, Trash2, Utensils } from 'lucide-react';
import type { ExerciseEntry, FoodEntry } from '../types';

export type UnifiedLogItem =
  | { kind: 'food'; data: FoodEntry }
  | { kind: 'exercise'; data: ExerciseEntry };

interface LogListProps {
  items: UnifiedLogItem[];
  onEditFood: (entry: FoodEntry) => void;
  onDeleteFood: (id: string) => void;
  onEditExercise: (entry: ExerciseEntry) => void;
  onDeleteExercise: (id: string) => void;
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function LogList({
  items,
  onEditFood,
  onDeleteFood,
  onEditExercise,
  onDeleteExercise,
}: LogListProps) {
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-zinc-800 bg-zinc-900/20 px-5 py-10 text-center">
        <p className="text-sm font-medium text-zinc-400">这一天还没有记录</p>
        <p className="mt-1 text-xs text-zinc-500">
          点击底部「拍照记一餐」或「手动 / 运动」开始记录
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {items.map((item) => {
        if (item.kind === 'food') {
          const f = item.data;
          return (
            <div
              key={`food-${f.id}`}
              className="flex items-center gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-3"
            >
              <button
                type="button"
                onClick={() => onEditFood(f)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left active:opacity-80"
              >
                {f.thumbnail ? (
                  <img
                    src={f.thumbnail}
                    alt={f.name}
                    className="h-12 w-12 shrink-0 rounded-xl object-cover"
                  />
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
                    <Utensils className="h-5 w-5" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-sm font-medium text-zinc-100">{f.name}</p>
                    <span className="shrink-0 text-sm font-semibold text-zinc-100">
                      +{Math.round(f.calories)}{' '}
                      <span className="text-[11px] font-normal text-zinc-400">kcal</span>
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-400">
                    <span>
                      碳 {Math.round(f.carbs)}g · 蛋 {Math.round(f.protein)}g · 脂{' '}
                      {Math.round(f.fat)}g
                    </span>
                    <span>{formatTime(f.createdAt)}</span>
                  </div>
                </div>
              </button>

              <button
                type="button"
                aria-label={`删除 ${f.name}`}
                onClick={() => onDeleteFood(f.id)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-zinc-500 transition hover:bg-zinc-800 hover:text-rose-400 active:scale-95"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          );
        }

        const ex = item.data;
        return (
          <div
            key={`ex-${ex.id}`}
            className="flex items-center gap-3 rounded-2xl border border-cyan-500/20 bg-cyan-950/20 p-3"
          >
            <button
              type="button"
              onClick={() => onEditExercise(ex)}
              className="flex min-w-0 flex-1 items-center gap-3 text-left active:opacity-80"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
                <Flame className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate text-sm font-medium text-zinc-100">{ex.name}</p>
                  <span className="shrink-0 text-sm font-semibold text-cyan-400">
                    -{Math.round(ex.calories)}{' '}
                    <span className="text-[11px] font-normal text-cyan-400/70">kcal</span>
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-400">
                  <span>运动消耗</span>
                  <span>{formatTime(ex.createdAt)}</span>
                </div>
              </div>
            </button>

            <button
              type="button"
              aria-label={`删除 ${ex.name}`}
              onClick={() => onDeleteExercise(ex.id)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-zinc-500 transition hover:bg-zinc-800 hover:text-rose-400 active:scale-95"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
