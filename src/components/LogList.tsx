import { useRef, useState, type ReactNode } from 'react';
import { Flame, Utensils } from 'lucide-react';
import {
  FOOD_PRESETS,
  QUICK_LOG_FOOD_IDS,
  scaleFoodPreset,
  type FoodPreset,
} from '../data/presets';
import type { ExerciseEntry, FoodEntry } from '../types';

const QUICK_EMOJI: Record<string, string> = {
  'chicken-breast': '🍗',
  'boiled-egg': '🥚',
  'cooked-rice': '🍚',
  'whey-protein': '🥤',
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

function formatTime(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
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
    <div className="relative overflow-hidden rounded-[20px] bg-[#C85A32]">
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

      {/* Foreground Card */}
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={handleContentClick}
        style={{ transform: `translateX(${currentOffset}px)` }}
        className={`relative z-10 flex w-full cursor-pointer items-center gap-3 bg-white p-3.5 shadow-[0_1px_10px_rgba(0,0,0,0.035)] ${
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
                className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-2 text-xs shadow-[0_1px_6px_rgba(0,0,0,0.04)] transition active:scale-95 active:bg-stone-50"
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

  return (
    <div className="space-y-2.5">
      {items.map((item) => {
        if (item.kind === 'food') {
          const f = item.data;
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
                  className="h-12 w-12 shrink-0 rounded-xl object-cover"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EEF4F1] text-[#234E3E]">
                  <Utensils className="h-5 w-5" />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate text-sm font-semibold text-stone-900">{f.name}</p>
                  <span className="shrink-0 text-sm font-bold tabular-nums text-stone-900">
                    +{Math.round(f.calories)}{' '}
                    <span className="text-[11px] font-normal text-stone-400">kcal</span>
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-stone-400">
                  <span className="tabular-nums">
                    <span className="text-[#5B8291]">碳{Math.round(f.carbs)}g</span> ·{' '}
                    <span className="text-[#234E3E]">蛋{Math.round(f.protein)}g</span> ·{' '}
                    <span className="text-[#D97745]">脂{Math.round(f.fat)}g</span>
                  </span>
                  <span>{formatTime(f.createdAt)}</span>
                </div>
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
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FDF3EC] text-[#D97745]">
              <Flame className="h-5 w-5" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="truncate text-sm font-semibold text-stone-900">{ex.name}</p>
                <span className="shrink-0 text-sm font-bold tabular-nums text-[#D97745]">
                  -{Math.round(ex.calories)}{' '}
                  <span className="text-[11px] font-normal text-[#D97745]/70">kcal</span>
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-stone-400">
                <span>运动消耗</span>
                <span>{formatTime(ex.createdAt)}</span>
              </div>
            </div>
          </SwipeToDeleteRow>
        );
      })}
    </div>
  );
}
