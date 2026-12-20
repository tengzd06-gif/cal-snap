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
  const activeBg = accent === 'amber' ? 'bg-stamp text-white' : 'bg-ink text-white';

  return (
    <div className="flex items-center justify-between gap-2">
      {mealType && onChangeMealType ? (
        <div className="flex items-center gap-1 rounded-full border-[1.5px] border-line bg-paper p-0.5">
          {MEAL_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeMealType(opt.id)}
              className={`rounded-full px-2.5 py-1 text-xs font-bold transition duration-150 active:scale-[0.97] ${
                mealType === opt.id ? activeBg : 'text-muted'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      ) : (
        <span className="text-xs font-semibold text-muted">记录时间</span>
      )}

      <label className="inline-flex shrink-0 items-center gap-1 rounded-full border-[1.5px] border-line bg-paper px-2.5 py-1 text-xs font-bold tabular-nums text-ink">
        <Clock className="h-3.5 w-3.5 text-muted" />
        <input
          type="time"
          value={timeValue}
          onChange={(e) => onChangeTime(e.target.value)}
          className="bg-transparent text-xs font-bold tabular-nums text-ink outline-none"
        />
      </label>
    </div>
  );
}
