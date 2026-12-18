import { Clock } from 'lucide-react';
import { MEAL_OPTIONS } from '../lib/mealTime';
import type { MealType } from '../types';

interface MealTimeBarProps {
  mealType?: MealType;
  onChangeMealType?: (meal: MealType) => void;
  timeValue: string;
  onChangeTime: (hhmm: string) => void;
  accent?: 'green' | 'amber';
}

export function MealTimeBar({
  mealType,
  onChangeMealType,
  timeValue,
  onChangeTime,
  accent = 'green',
}: MealTimeBarProps) {
  const activeBg = accent === 'amber' ? 'bg-[#D97745] text-white' : 'bg-[#234E3E] text-white';

  return (
    <div className="flex items-center justify-between gap-2">
      {mealType && onChangeMealType ? (
        <div className="flex items-center gap-1 rounded-full bg-[#EDEDED] p-1">
          {MEAL_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeMealType(opt.id)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                mealType === opt.id ? activeBg : 'text-stone-500'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      ) : (
        <span className="text-xs font-medium text-stone-500">记录时间</span>
      )}

      <label className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#EDEDED] px-2.5 py-1 text-xs font-semibold tabular-nums text-stone-700">
        <Clock className="h-3 w-3 text-stone-400" />
        <input
          type="time"
          value={timeValue}
          onChange={(e) => onChangeTime(e.target.value)}
          className="bg-transparent text-xs font-semibold tabular-nums text-stone-800 outline-none"
        />
      </label>
    </div>
  );
}
