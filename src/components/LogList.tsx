import { useRef, useState, type ReactNode } from 'react';
import { Camera, ChevronDown, Flame, Plus } from 'lucide-react';
import {
  FOOD_PRESETS,
  QUICK_LOG_FOOD_IDS,
  scaleFoodPreset,
  type FoodPreset,
} from '../data/presets';
import {
  DISPLAY_MEAL_LABELS,
  DISPLAY_MEAL_SLOTS,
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
    <div className="relative overflow-hidden bg-over">
      {/* Right Revealed Delete Action */}
      <button
        type="button"
        onClick={handleDeleteClick}
        style={{ width: `${actionWidth}px` }}
        className={`absolute inset-y-0 right-0 flex items-center justify-center text-xs font-semibold text-white transition-all duration-200 ${
          confirming ? 'bg-rose-600' : 'bg-over'
        }`}
      >
        {confirming ? '确认删除' : '删除'}
      </button>

      {/* Foreground Row */}
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={handleContentClick}
        style={{ transform: `translateX(${currentOffset}px)` }}
        className={`relative z-10 flex w-full cursor-pointer items-center gap-3.5 bg-surface px-4 py-3.5 active:bg-paper/60 ${
          dragX === null ? 'transition-transform duration-200 ease-out' : ''
        }`}
      >
        {children}
      </div>
    </div>
  );
}

function SectionHeading({
  title,
  action,
}: {
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="border-b-2 border-ink pb-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="inline-flex items-center gap-2 text-[20px] font-extrabold leading-none tracking-tight text-ink">
          <span aria-hidden="true" className="h-2.5 w-2.5 bg-caramel" />
          <span>{title}</span>
        </h2>
        {action}
      </div>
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
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  if (items.length === 0) {
    const quickPresets = QUICK_LOG_FOOD_IDS.map((id) =>
      FOOD_PRESETS.find((f) => f.id === id),
    ).filter((item): item is FoodPreset => Boolean(item));

    return (
      <div className="space-y-4">
        <SectionHeading title="今日流水" />

        {/* Poster-style empty state */}
        <div className="flex flex-col items-center rounded-card border border-line bg-surface px-6 py-8 text-center shadow-card">
          <div className="flex h-20 w-20 -rotate-6 items-center justify-center rounded-full border-2 border-dashed border-ink/30">
            <span className="text-xs font-bold tracking-widest text-muted">待盖章</span>
          </div>

          <h3 className="mt-4 text-[26px] font-extrabold leading-tight tracking-tight text-ink">
            今天还没记
          </h3>
          <p className="mt-1.5 text-[14px] text-muted">
            拍下你的第一餐，让今天的食卡开张。
          </p>

          {onSnapFirstMeal && (
            <button
              type="button"
              onClick={onSnapFirstMeal}
              className="mt-5 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-pine px-7 py-3 text-[15px] font-semibold text-white shadow-card transition duration-150 active:scale-[0.97]"
            >
              <Camera className="h-[18px] w-[18px]" strokeWidth={2.2} />
              <span>拍第一餐</span>
            </button>
          )}
        </div>

        {/* Quick log presets */}
        <div className="space-y-2.5">
          <p className="text-xs font-medium text-muted">常用快记 · 点一下记入今日</p>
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
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-2 text-xs font-medium text-ink shadow-card transition duration-150 active:scale-[0.97]"
                >
                  <Plus className="h-3.5 w-3.5 text-pine" strokeWidth={2.4} />
                  <span className="font-semibold text-ink">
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

  const renderFoodCard = (f: FoodEntry) => {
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
        {f.thumbnail && (
          <img
            src={f.thumbnail}
            alt={f.name}
            className="h-14 w-14 shrink-0 rounded-inner object-cover ring-1 ring-line"
          />
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate text-[15px] font-semibold text-ink">{f.name}</p>
            <span className="shrink-0 text-[19px] font-extrabold leading-none tabular-nums text-ink">
              {formatNum(f.calories)}{' '}
              <span className="text-xs font-medium text-muted">kcal</span>
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted">
            <span className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-0.5 tabular-nums">
              <span className="inline-flex items-center gap-1">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-carbs" />
                <span>碳 {formatNum(f.carbs)}g</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-protein" />
                <span>蛋 {formatNum(f.protein)}g</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-fat" />
                <span>脂 {formatNum(f.fat)}g</span>
              </span>
            </span>
            <span className="shrink-0 tabular-nums">{formatTimeHHMM(f.createdAt)}</span>
          </div>
        </div>
      </SwipeToDeleteRow>
    );
  };

  const renderExerciseCard = (ex: ExerciseEntry) => {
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
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-inner bg-paper text-caramel">
          <Flame className="h-5 w-5" strokeWidth={2} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate text-[15px] font-semibold text-ink">{ex.name}</p>
            <span className="shrink-0 text-[19px] font-extrabold leading-none tabular-nums text-caramel">
              -{Math.round(ex.calories)}{' '}
              <span className="text-xs font-medium text-muted">kcal</span>
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-xs text-muted">
            <span>运动消耗</span>
            <span className="tabular-nums">{formatTimeHHMM(ex.createdAt)}</span>
          </div>
        </div>
      </SwipeToDeleteRow>
    );
  };

  const foodEntries: FoodEntry[] = [];
  const exerciseEntries: ExerciseEntry[] = [];

  for (const item of items) {
    if (item.kind === 'food') {
      foodEntries.push(item.data);
    } else {
      exerciseEntries.push(item.data);
    }
  }

  const { lunchBoundaryMins, dinnerBoundaryMins } = computeMealBoundaries(foodEntries);
  const foodGroups: Record<DisplayMealSlot, FoodEntry[]> = {
    breakfast: [],
    snack_morning: [],
    lunch: [],
    snack_afternoon: [],
    dinner: [],
    snack_night: [],
  };

  for (const entry of foodEntries) {
    const slot = resolveDisplayMealSlot(entry, lunchBoundaryMins, dinnerBoundaryMins);
    foodGroups[slot].push(entry);
  }

  const activeGroupKeys = [
    ...DISPLAY_MEAL_SLOTS.filter((slotKey) => foodGroups[slotKey].length > 0),
    ...(exerciseEntries.length > 0 ? ['exercise'] : []),
  ];

  const allCollapsed =
    activeGroupKeys.length > 0 && activeGroupKeys.every((key) => collapsedGroups[key]);

  const toggleGroup = (key: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleAllGroups = () => {
    const nextValue = !allCollapsed;
    const nextState: Record<string, boolean> = {};
    for (const key of activeGroupKeys) {
      nextState[key] = nextValue;
    }
    setCollapsedGroups(nextState);
  };

  return (
    <div className="space-y-3.5">
      <SectionHeading
        title="今日流水"
        action={
          activeGroupKeys.length > 0 ? (
            <button
              type="button"
              onClick={toggleAllGroups}
              className="text-xs font-medium text-muted transition duration-150 hover:text-ink active:scale-[0.97]"
            >
              {allCollapsed ? '全部展开' : '全部收起'}
            </button>
          ) : undefined
        }
      />

      <div className="space-y-3">
        {DISPLAY_MEAL_SLOTS.map((slotKey) => {
          const list = foodGroups[slotKey];
          if (list.length === 0) return null;
          const sorted = [...list].sort((a, b) => b.createdAt - a.createdAt);
          const sumKcal = sorted.reduce((acc, f) => acc + f.calories, 0);
          const isCollapsed = Boolean(collapsedGroups[slotKey]);
          const latestTime = formatTimeHHMM(sorted[0].createdAt);

          return (
            <section
              key={slotKey}
              className="overflow-hidden rounded-card border border-line bg-surface shadow-card"
            >
              <button
                type="button"
                onClick={() => toggleGroup(slotKey)}
                aria-expanded={!isCollapsed}
                className={`flex min-h-[44px] w-full items-center justify-between px-4 py-2.5 text-left transition duration-150 active:bg-paper/60 ${
                  !isCollapsed ? 'border-b border-line' : ''
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-ink px-2.5 py-0.5 text-xs font-bold text-white">
                    <span>{DISPLAY_MEAL_LABELS[slotKey]}</span>
                    <span className="font-normal text-white/75 tabular-nums">{latestTime}</span>
                  </span>
                  <span className="text-xs font-medium text-muted tabular-nums">
                    {sorted.length} 项
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[14px] font-extrabold tabular-nums text-ink">
                  <span>+{formatNum(sumKcal)} kcal</span>
                  <ChevronDown
                    className={`h-4 w-4 text-muted transition-transform duration-200 ${
                      isCollapsed ? '-rotate-90' : ''
                    }`}
                  />
                </span>
              </button>
              {!isCollapsed && (
                <div className="divide-y divide-line">{sorted.map(renderFoodCard)}</div>
              )}
            </section>
          );
        })}

        {exerciseEntries.length > 0 && (() => {
          const isCollapsed = Boolean(collapsedGroups.exercise);
          const sumBurn = exerciseEntries.reduce(
            (acc, ex) => acc + Math.round(ex.calories),
            0,
          );

          return (
            <section
              key="exercise"
              className="overflow-hidden rounded-card border border-line bg-surface shadow-card"
            >
              <button
                type="button"
                onClick={() => toggleGroup('exercise')}
                aria-expanded={!isCollapsed}
                className={`flex min-h-[44px] w-full items-center justify-between px-4 py-2.5 text-left transition duration-150 active:bg-paper/60 ${
                  !isCollapsed ? 'border-b border-line' : ''
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <span className="inline-flex items-center rounded-full bg-ink px-2.5 py-0.5 text-xs font-bold text-white">
                    运动
                  </span>
                  <span className="text-xs font-medium text-muted tabular-nums">
                    {exerciseEntries.length} 项
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[14px] font-extrabold tabular-nums text-caramel">
                  <span>-{sumBurn} kcal</span>
                  <ChevronDown
                    className={`h-4 w-4 text-muted transition-transform duration-200 ${
                      isCollapsed ? '-rotate-90' : ''
                    }`}
                  />
                </span>
              </button>
              {!isCollapsed && (
                <div className="divide-y divide-line">
                  {[...exerciseEntries]
                    .sort((a, b) => b.createdAt - a.createdAt)
                    .map(renderExerciseCard)}
                </div>
              )}
            </section>
          );
        })()}
      </div>
    </div>
  );
}
