import { useRef, useState, type ReactNode } from 'react';
import { ChevronDown, Flame } from 'lucide-react';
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

const QUICK_EMOJI: Record<string, string> = {
  'chicken-breast': '🍗',
  'boiled-egg': '🥚',
  'cooked-rice': '🍚',
  'whey-protein': '🥤',
};

const DISPLAY_MEAL_DOTS: Record<DisplayMealSlot, string> = {
  breakfast: 'bg-[#E59852]',
  snack_morning: 'bg-stone-400',
  lunch: 'bg-[#234E3E]',
  snack_afternoon: 'bg-stone-400',
  dinner: 'bg-[#5B8291]',
  snack_night: 'bg-stone-500',
};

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
    <div className="relative overflow-hidden bg-[#C85A32]">
      {/* Right Revealed Delete Action */}
      <button
        type="button"
        onClick={handleDeleteClick}
        style={{ width: `${actionWidth}px` }}
        className={`absolute inset-y-0 right-0 flex items-center justify-center text-xs font-semibold text-white transition-all duration-200 ${
          confirming ? 'bg-rose-600' : 'bg-[#C85A32]'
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
        className={`relative z-10 flex w-full cursor-pointer items-center gap-3 bg-white px-4 py-3 active:bg-[#F7F7F7] ${
          dragX === null ? 'transition-transform duration-200 ease-out' : ''
        }`}
      >
        {children}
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
}: LogListProps) {
  const [openRowKey, setOpenRowKey] = useState<string | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  if (items.length === 0) {
    const quickPresets = QUICK_LOG_FOOD_IDS.map((id) =>
      FOOD_PRESETS.find((f) => f.id === id),
    ).filter((item): item is FoodPreset => Boolean(item));

    return (
      <div className="space-y-2.5">
        <p className="px-1 text-xs font-medium text-stone-400">常用快记 · 点一下记入今日</p>
        <div className="flex flex-wrap gap-2">
          {quickPresets.map((preset) => {
            const scaled = scaleFoodPreset(preset, preset.defaultAmount);
            const emoji = QUICK_EMOJI[preset.id] ?? '🍽️';
            const portion =
              preset.unitType === 'g'
                ? `${preset.defaultAmount}g`
                : `${preset.defaultAmount}${preset.unitLabel}`;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onQuickLogFood(preset)}
                className="inline-flex items-center gap-2 rounded-full border border-[#E5E5E5] bg-white px-3.5 py-2 text-xs shadow-[0_1px_4px_rgba(0,0,0,0.03)] transition active:scale-95 active:bg-[#F7F7F7]"
              >
                <span aria-hidden="true" className="text-sm leading-none">
                  {emoji}
                </span>
                <span className="font-medium text-stone-800">
                  {preset.name} {portion}
                </span>
                <span className="tabular-nums text-stone-400">{scaled.calories}</span>
              </button>
            );
          })}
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
            className="h-10 w-10 shrink-0 rounded-xl object-cover ring-1 ring-[#E5E5E5]"
          />
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate text-[14px] font-semibold text-stone-900">{f.name}</p>
            <span className="shrink-0 text-[14px] font-bold tabular-nums text-stone-900">
              +{formatNum(f.calories)}{' '}
              <span className="text-[11px] font-normal text-stone-400">kcal</span>
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] text-stone-400">
            <span className="tabular-nums">
              碳 <span className="font-medium text-stone-600">{formatNum(f.carbs)}g</span> · 蛋{' '}
              <span className="font-medium text-stone-600">{formatNum(f.protein)}g</span> · 脂{' '}
              <span className="font-medium text-stone-600">{formatNum(f.fat)}g</span>
            </span>
            <span className="tabular-nums">{formatTimeHHMM(f.createdAt)}</span>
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
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FDF3EC] text-[#D97745]">
          <Flame className="h-4 w-4" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate text-[14px] font-semibold text-stone-900">{ex.name}</p>
            <span className="shrink-0 text-[14px] font-bold tabular-nums text-[#D97745]">
              -{Math.round(ex.calories)}{' '}
              <span className="text-[11px] font-normal text-[#D97745]/70">kcal</span>
            </span>
          </div>
          <div className="mt-0.5 flex items-center justify-between text-[11px] text-stone-400">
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
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-xs font-medium tracking-wide text-stone-500">
          今日流水 ({items.length})
        </h2>
        {activeGroupKeys.length > 0 && (
          <button
            type="button"
            onClick={toggleAllGroups}
            className="text-[11px] font-medium text-stone-400 transition hover:text-stone-600 active:scale-95"
          >
            {allCollapsed ? '全部展开' : '全部收起'}
          </button>
        )}
      </div>

      <div className="space-y-3">
        {DISPLAY_MEAL_SLOTS.map((slotKey) => {
          const list = foodGroups[slotKey];
          if (list.length === 0) return null;
          const sorted = [...list].sort((a, b) => b.createdAt - a.createdAt);
          const sumKcal = sorted.reduce((acc, f) => acc + f.calories, 0);
          const isCollapsed = Boolean(collapsedGroups[slotKey]);

          return (
            <section
              key={slotKey}
              className="overflow-hidden rounded-[22px] border border-[#E5E5E5] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.025)]"
            >
              <button
                type="button"
                onClick={() => toggleGroup(slotKey)}
                aria-expanded={!isCollapsed}
                className={`flex w-full items-center justify-between bg-[#F7F7F7] px-4 py-2.5 text-left transition active:bg-[#F0F0F5] ${
                  !isCollapsed ? 'border-b border-[#ECECEC]' : ''
                }`}
              >
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-stone-700">
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 rounded-full ${DISPLAY_MEAL_DOTS[slotKey]}`}
                  />
                  <span>{DISPLAY_MEAL_LABELS[slotKey]}</span>
                  <span className="text-[11px] font-normal text-stone-400">
                    ({sorted.length})
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tabular-nums text-stone-500">
                  <span>+{formatNum(sumKcal)} kcal</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-stone-400 transition-transform duration-200 ${
                      isCollapsed ? '-rotate-90' : ''
                    }`}
                  />
                </span>
              </button>
              {!isCollapsed && (
                <div className="divide-y divide-[#ECECEC]">{sorted.map(renderFoodCard)}</div>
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
              className="overflow-hidden rounded-[22px] border border-[#E5E5E5] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.025)]"
            >
              <button
                type="button"
                onClick={() => toggleGroup('exercise')}
                aria-expanded={!isCollapsed}
                className={`flex w-full items-center justify-between bg-[#F7F7F7] px-4 py-2.5 text-left transition active:bg-[#F0F0F5] ${
                  !isCollapsed ? 'border-b border-[#ECECEC]' : ''
                }`}
              >
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#D97745]">
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#D97745]" />
                  <span>运动</span>
                  <span className="text-[11px] font-normal text-[#D97745]/70">
                    ({exerciseEntries.length})
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tabular-nums text-[#D97745]">
                  <span>-{sumBurn} kcal</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${
                      isCollapsed ? '-rotate-90' : ''
                    }`}
                  />
                </span>
              </button>
              {!isCollapsed && (
                <div className="divide-y divide-[#ECECEC]">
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
