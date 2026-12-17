import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Loader2, RefreshCw, Sparkles, X } from 'lucide-react';
import { estimateFoodFromImage } from '../lib/ai';
import type { ProcessedImage } from '../lib/image';
import {
  buildTimestampForDate,
  formatTimeHHMM,
  inferMealTypeFromTimestamp,
} from '../lib/mealTime';
import type { AISettings, FoodEntry, MealType } from '../types';
import { MealTimeBar } from './MealTimeBar';

interface SnapReviewModalProps {
  image: ProcessedImage;
  aiSettings: AISettings;
  selectedDate: string;
  onClose: () => void;
  onSave: (entry: FoodEntry) => Promise<void>;
  onOpenSettings: () => void;
}

const COOKING_CHIPS = ['无油/空气炸锅', '水煮/清蒸', '少油', '重油外卖'];

export function SnapReviewModal({
  image,
  aiSettings,
  selectedDate,
  onClose,
  onSave,
  onOpenSettings,
}: SnapReviewModalProps) {
  const [status, setStatus] = useState<'analyzing' | 'ready' | 'error'>('analyzing');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [note, setNote] = useState<string | undefined>(undefined);
  const [extraNote, setExtraNote] = useState('');

  const [name, setName] = useState('');
  const [calories, setCalories] = useState('');
  const [carbs, setCarbs] = useState('0');
  const [protein, setProtein] = useState('0');
  const [fat, setFat] = useState('0');
  const [fiber, setFiber] = useState('0');
  const [sodiumMg, setSodiumMg] = useState('0');
  const [potassiumMg, setPotassiumMg] = useState('0');
  const [mealType, setMealType] = useState<MealType>(() =>
    inferMealTypeFromTimestamp(Date.now()),
  );
  const [timeValue, setTimeValue] = useState(() => formatTimeHHMM(Date.now()));
  const [saving, setSaving] = useState(false);

  const runEstimation = useCallback(
    async (customNote?: string) => {
      setStatus('analyzing');
      setErrorMsg(null);
      try {
        const result = await estimateFoodFromImage(image.aiDataUrl, aiSettings, customNote);
        setName(result.name);
        setCalories(String(result.calories));
        setCarbs(String(result.carbs));
        setProtein(String(result.protein));
        setFat(String(result.fat));
        setFiber(String(result.fiber));
        setSodiumMg(String(result.sodiumMg));
        setPotassiumMg(String(result.potassiumMg));
        setNote(result.note);
        setStatus('ready');
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'AI 识别失败，可手动填写或重试');
        setStatus('error');
      }
    },
    [image.aiDataUrl, aiSettings],
  );

  useEffect(() => {
    void runEstimation();
  }, [runEstimation]);

  const handleToggleChip = (chip: string) => {
    setExtraNote((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return chip;
      if (trimmed.includes(chip)) return trimmed;
      return `${trimmed} ${chip}`;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave({
        id: crypto.randomUUID(),
        date: selectedDate,
        name: name.trim(),
        calories: Math.max(0, Math.round(Number(calories) || 0)),
        carbs: Math.max(0, Math.round(Number(carbs) || 0)),
        protein: Math.max(0, Math.round(Number(protein) || 0)),
        fat: Math.max(0, Math.round(Number(fat) || 0)),
        fiber: Math.max(0, Math.round(Number(fiber) || 0)),
        sodiumMg: Math.max(0, Math.round(Number(sodiumMg) || 0)),
        potassiumMg: Math.max(0, Math.round(Number(potassiumMg) || 0)),
        mealType,
        thumbnail: image.thumbnailDataUrl,
        source: 'ai',
        createdAt: buildTimestampForDate(selectedDate, timeValue),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/25 backdrop-blur-xs sm:items-center"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-md flex-col rounded-t-[28px] bg-[#F7F5F0] text-stone-900 shadow-2xl sm:rounded-[28px]"
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#234E3E]" />
            <h2 className="text-lg font-bold tracking-tight text-stone-900">AI 识图确认</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-stone-500 shadow-xs transition active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3.5 overflow-y-auto px-5 pb-4">
          <div className="flex items-center gap-3.5 rounded-[22px] bg-white p-3 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
            <img
              src={image.aiDataUrl}
              alt="食物照片"
              className="h-20 w-20 shrink-0 rounded-xl object-cover"
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              {status === 'analyzing' && (
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#234E3E]">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>正在识别食物与估算营养...</span>
                  </div>
                  <p className="text-[11px] text-stone-400">
                    支持单餐与多道菜同框，单盘近拍更准
                  </p>
                </div>
              )}

              {status === 'ready' && (
                <>
                  <p className="text-xs font-semibold text-[#234E3E]">
                    识别完成，可直接微调后入账
                  </p>
                  {note && <p className="text-[11px] text-stone-500">{note}</p>}
                </>
              )}

              {status === 'error' && (
                <div className="space-y-1.5">
                  <p className="text-xs leading-relaxed text-[#C85A32]">{errorMsg}</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void runEstimation(extraNote)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#F7F5F0] px-2.5 py-1 text-[11px] font-medium text-stone-700 active:scale-95"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>重试</span>
                    </button>
                    {!aiSettings.apiKey.trim() && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenSettings();
                        }}
                        className="rounded-lg bg-[#234E3E]/10 px-2.5 py-1 text-[11px] font-semibold text-[#234E3E] active:scale-95"
                      >
                        去配置 API Key
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Optional Cooking Method / Portion Refinement */}
          {status !== 'analyzing' && (
            <div className="space-y-2.5 rounded-[22px] bg-white p-3.5 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-stone-500">
                  觉得做法或重量猜偏了？补充说明重算
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {COOKING_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => handleToggleChip(chip)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition active:scale-95 ${
                      extraNote.includes(chip)
                        ? 'bg-[#234E3E] text-white'
                        : 'bg-[#F7F5F0] text-stone-600'
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={extraNote}
                  onChange={(e) => setExtraNote(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (extraNote.trim()) void runEstimation(extraNote);
                    }
                  }}
                  placeholder="如：空气炸锅无油 200g"
                  className="min-w-0 flex-1 rounded-xl bg-[#F7F5F0] px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 outline-none"
                />
                <button
                  type="button"
                  disabled={!extraNote.trim()}
                  onClick={() => void runEstimation(extraNote)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#234E3E] px-3 py-2 text-xs font-semibold text-white transition active:scale-95 disabled:opacity-35"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>重算</span>
                </button>
              </div>
            </div>
          )}

          <div className="divide-y divide-[#F1EFE9] overflow-hidden rounded-[22px] bg-white shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
            <label className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="shrink-0 text-sm text-stone-500">食物名称</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={status === 'analyzing' ? '识别中...' : '输入食物名称'}
                className="w-full text-right text-sm font-medium text-stone-900 placeholder:text-stone-300 outline-none"
              />
            </label>

            <label className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="shrink-0 text-sm text-stone-500">热量 (kcal)</span>
              <input
                type="number"
                min="0"
                required
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
                placeholder="0"
                className="w-28 text-right text-sm font-bold tabular-nums text-stone-900 placeholder:text-stone-300 outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="rounded-[20px] bg-white px-3.5 py-2.5 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
              <span className="block text-[11px] font-semibold text-[#5B8291]">
                碳水 (g)
              </span>
              <input
                type="number"
                min="0"
                value={carbs}
                onChange={(e) => setCarbs(e.target.value)}
                className="mt-1 w-full text-base font-bold tabular-nums text-stone-900 outline-none"
              />
            </label>
            <label className="rounded-[20px] bg-white px-3.5 py-2.5 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
              <span className="block text-[11px] font-semibold text-[#234E3E]">
                蛋白 (g)
              </span>
              <input
                type="number"
                min="0"
                value={protein}
                onChange={(e) => setProtein(e.target.value)}
                className="mt-1 w-full text-base font-bold tabular-nums text-stone-900 outline-none"
              />
            </label>
            <label className="rounded-[20px] bg-white px-3.5 py-2.5 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
              <span className="block text-[11px] font-semibold text-[#D97745]">
                脂肪 (g)
              </span>
              <input
                type="number"
                min="0"
                value={fat}
                onChange={(e) => setFat(e.target.value)}
                className="mt-1 w-full text-base font-bold tabular-nums text-stone-900 outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="rounded-[20px] bg-white px-3.5 py-2 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
              <span className="block text-[10px] font-medium text-stone-400">
                钠 (mg)
              </span>
              <input
                type="number"
                min="0"
                value={sodiumMg}
                onChange={(e) => setSodiumMg(e.target.value)}
                className="mt-0.5 w-full text-sm font-bold tabular-nums text-stone-800 outline-none"
              />
            </label>
            <label className="rounded-[20px] bg-white px-3.5 py-2 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
              <span className="block text-[10px] font-medium text-stone-400">
                钾 (mg)
              </span>
              <input
                type="number"
                min="0"
                value={potassiumMg}
                onChange={(e) => setPotassiumMg(e.target.value)}
                className="mt-0.5 w-full text-sm font-bold tabular-nums text-stone-800 outline-none"
              />
            </label>
            <label className="rounded-[20px] bg-white px-3.5 py-2 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
              <span className="block text-[10px] font-medium text-stone-400">
                纤维 (g)
              </span>
              <input
                type="number"
                min="0"
                value={fiber}
                onChange={(e) => setFiber(e.target.value)}
                className="mt-0.5 w-full text-sm font-bold tabular-nums text-stone-800 outline-none"
              />
            </label>
          </div>
        </div>

        <div className="space-y-3 border-t border-stone-200/70 bg-white px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <MealTimeBar
            mealType={mealType}
            onChangeMealType={setMealType}
            timeValue={timeValue}
            onChangeTime={setTimeValue}
          />
          <button
            type="submit"
            disabled={saving || status === 'analyzing' || !name.trim()}
            className="w-full rounded-2xl bg-[#234E3E] py-3.5 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-40"
          >
            {saving ? '保存中...' : '确认记入今日'}
          </button>
        </div>
      </form>
    </div>
  );
}
