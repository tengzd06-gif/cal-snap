import { useRef, useState, type ReactNode } from 'react';
import { Camera, Plus } from 'lucide-react';
import {
  FOOD_PRESETS,
  QUICK_LOG_FOOD_IDS,
  scaleFoodPreset,
  type FoodPreset,
} from '../data/presets';
import {
  computeMealBoundaries,
  formatTimeHHMM,
  resolveDisplayMealSlot,
  type DisplayMealSlot,
} from '../lib/mealTime';
import { formatNum } from '../lib/nutrition';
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
  onQuickLogFood: (preset: FoodPreset) => void;
  onSnapFirstMeal?: () => void;
}

const MEAL_TILE_META: Record<DisplayMealSlot, { char: string; style: string }> = {
  breakfast: { char: '早', style: 'bg-ink text-white' },
  snack_morning: { char: '加', style: 'bg-line text-ink' },
  lunch: { char: '午', style: 'bg-stamp text-white' },
  snack_afternoon: { char: '茶', style: 'bg-line text-ink' },
  dinner: { char: '晚', style: 'bg-ink text-white' },
  snack_night: { char: '宵', style: 'bg-stamp text-white' },
};

interface SwipeRowProps {
  rowKey: string;
  isOpen: boolean;
  onOpen: (key: string | null) => void;
  onDelete: () => void;
  onTapContent: () => void;
  children: ReactNode;
}

function SwipeToDeleteRow({
  rowKey,
  isOpen,
  onOpen,
  onDelete,
  onTapContent,
  children,
}: SwipeRowProps) {
  const [dragX, setDragX] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);

  const startRef = useRef<{ x: number; y: number; baseOffset: number; locked: 'h' | 'v' | null }>({
    x: 0,
    y: 0,
    baseOffset: 0,
    locked: null,
  });

  const actionWidth = confirming ? 96 : 76;
  const currentOffset = dragX !== null ? dragX : isOpen ? -actionWidth : 0;

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    startRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      baseOffset: isOpen ? -actionWidth : 0,
      locked: null,
    };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    const dx = touch.clientX - startRef.current.x;
    const dy = touch.clientY - startRef.current.y;

    if (!startRef.current.locked) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      startRef.current.locked = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
    }

    if (startRef.current.locked !== 'h') return;

    const raw = startRef.current.baseOffset + dx;
    const clamped = Math.max(-108, Math.min(0, raw));
    setDragX(clamped);
  };

  const handleTouchEnd = () => {
    if (dragX === null) return;
    if (dragX <= -36) {
      onOpen(rowKey);
    } else {
      onOpen(null);
      setConfirming(false);
    }
    setDragX(null);
  };

  const handleContentClick = () => {
    if (isOpen) {
      onOpen(null);
      setConfirming(false);
      return;
    }
    onTapContent();
  };

  const handleDeleteClick = () => {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setConfirming(false);
    onOpen(null);
    onDelete();
  };

  return (
    <div className="relative overflow-hidden rounded-meal border-[1.5px] border-line bg-stamp">
      {/* Right Revealed Delete Action */}
      <button
        type="button"
        onClick={handleDeleteClick}
        style={{ width: `${actionWidth}px` }}
        className={`absolute inset-y-0 right-0 flex items-center justify-center text-xs font-extrabold text-white transition-all duration-200 ${
          confirming ? 'bg-ink' : 'bg-stamp'
        }`}
      >
        {confirming ? '确认删除' : '删除'}
      </button>

      {/* Foreground Card */}
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={handleContentClick}
        style={{ transform: `translateX(${currentOffset}px)` }}
        className={`relative z-10 flex w-full cursor-pointer items-center gap-3.5 bg-ticket p-3.5 active:bg-paper/60 ${
          dragX === null ? 'transition-transform duration-200 ease-out' : ''
        }`}
      >
        {children}
      </div>
    </div>
  );
}

function SectionHeading({ title }: { title: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 bg-stamp" />
      <h2 className="shrink-0 text-[20px] font-black leading-none tracking-tight text-ink">
        {title}
      </h2>
      <div aria-hidden="true" className="h-[2px] flex-1 bg-ink" />
    </div>
  );
}

export function LogList({
  items,
  onEditFood,
  onDeleteFood,
  onEditExercise,
  onDeleteExercise,
  onQuickLogFood,
  onSnapFirstMeal,
}: LogListProps) {
  const [openRowKey, setOpenRowKey] = useState<string | null>(null);

  if (items.length === 0) {
    const quickPresets = QUICK_LOG_FOOD_IDS.map((id) =>
      FOOD_PRESETS.find((f) => f.id === id),
    ).filter((item): item is FoodPreset => Boolean(item));

    return (
      <div className="space-y-4">
        <SectionHeading title="今日流水" />

        {/* Empty state: un-stamped red seal + poster CTA */}
        <div className="flex flex-col items-center rounded-ticket border-[1.5px] border-line bg-ticket px-6 py-8 text-center">
          <div className="flex h-20 w-20 -rotate-6 items-center justify-center rounded-full border-2 border-dashed border-stamp">
            <span className="text-xs font-extrabold tracking-widest text-stamp">待盖章</span>
          </div>

          <h3 className="mt-4 text-[26px] font-black leading-tight tracking-tight text-ink">
            今天还没记
          </h3>
          <p className="mt-1.5 text-[14px] text-muted">
            拍下第一餐，往今天的食票上添一行。
          </p>

          {onSnapFirstMeal && (
            <button
              type="button"
              onClick={onSnapFirstMeal}
              className="mt-5 inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border-2 border-ink bg-stamp px-7 py-3 text-[15px] font-extrabold text-white shadow-btn transition duration-150 active:scale-[0.97]"
            >
              <Camera className="h-[18px] w-[18px]" strokeWidth={2.2} />
              <span>拍第一餐</span>
            </button>
          )}
        </div>

        {/* Quick log presets */}
        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-muted">常用快记 · 点一下记入今日</p>
          <div className="flex flex-wrap gap-2">
            {quickPresets.map((preset) => {
              const scaled = scaleFoodPreset(preset, preset.defaultAmount);
              const portion =
                preset.unitType === 'g'
                  ? `${preset.defaultAmount}g`
                  : `${preset.defaultAmount}${preset.unitLabel}`;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onQuickLogFood(preset)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border-[1.5px] border-line bg-ticket px-3.5 py-2 text-xs font-semibold text-ink transition duration-150 active:scale-[0.97]"
                >
                  <Plus className="h-3.5 w-3.5 text-stamp" strokeWidth={2.5} />
                  <span>
                    {preset.name} {portion}
                  </span>
                  <span className="tabular-nums text-muted">{scaled.calories}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  const foodEntries: FoodEntry[] = [];
  for (const item of items) {
    if (item.kind === 'food') {
      foodEntries.push(item.data);
    }
  }
  const { lunchBoundaryMins, dinnerBoundaryMins } = computeMealBoundaries(foodEntries);

  return (
    <div className="space-y-3.5">
      <SectionHeading title="今日流水" />

      <div className="space-y-2.5">
        {items.map((item) => {
          if (item.kind === 'food') {
            const f = item.data;
            const slot = resolveDisplayMealSlot(f, lunchBoundaryMins, dinnerBoundaryMins);
            const tile = MEAL_TILE_META[slot];
            const rowKey = `food-${f.id}`;

            return (
              <SwipeToDeleteRow
                key={rowKey}
                rowKey={rowKey}
                isOpen={openRowKey === rowKey}
                onOpen={setOpenRowKey}
                onTapContent={() => onEditFood(f)}
                onDelete={() => onDeleteFood(f.id)}
              >
                {f.thumbnail ? (
                  <img
                    src={f.thumbnail}
                    alt={f.name}
                    className="h-14 w-14 shrink-0 rounded-inner border border-line object-cover"
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-inner text-[22px] font-black ${tile.style}`}
                  >
                    {tile.char}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-extrabold text-ink">{f.name}</p>
                  <p className="mt-1 text-xs font-medium leading-snug tracking-tight tabular-nums text-muted">
                    {formatTimeHHMM(f.createdAt)} · 碳{formatNum(f.carbs)}g·蛋
                    {formatNum(f.protein)}g·脂{formatNum(f.fat)}g
                  </p>
                </div>

                <div className="shrink-0 text-right tabular-nums">
                  <p className="text-[21px] font-black leading-none text-ink">
                    {formatNum(f.calories)}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-muted">kcal</p>
                </div>
              </SwipeToDeleteRow>
            );
          }

          const ex = item.data;
          const rowKey = `ex-${ex.id}`;
          return (
            <SwipeToDeleteRow
              key={rowKey}
              rowKey={rowKey}
              isOpen={openRowKey === rowKey}
              onOpen={setOpenRowKey}
              onTapContent={() => onEditExercise(ex)}
              onDelete={() => onDeleteExercise(ex.id)}
            >
              <div
                aria-hidden="true"
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-inner bg-stamp text-[22px] font-black text-white"
              >
                运
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-extrabold text-ink">{ex.name}</p>
                <p className="mt-1 text-xs font-medium tabular-nums text-muted">
                  {formatTimeHHMM(ex.createdAt)} · 运动抵扣
                </p>
              </div>

              <div className="shrink-0 text-right tabular-nums">
                <p className="text-[21px] font-black leading-none text-stamp">
                  -{Math.round(ex.calories)}
                </p>
                <p className="mt-1 text-xs font-semibold text-muted">kcal</p>
              </div>
            </SwipeToDeleteRow>
          );
        })}
      </div>
    </div>
  );
}
