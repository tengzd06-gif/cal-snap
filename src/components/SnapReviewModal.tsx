import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Loader2, RefreshCw, Sparkles, X } from 'lucide-react';
import { estimateFoodFromImage } from '../lib/ai';
import type { ProcessedImage } from '../lib/image';
import type { AISettings, FoodEntry } from '../types';

interface SnapReviewModalProps {
  image: ProcessedImage;
  aiSettings: AISettings;
  selectedDate: string;
  onClose: () => void;
  onSave: (entry: FoodEntry) => Promise<void>;
  onOpenSettings: () => void;
}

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

  const [name, setName] = useState('');
  const [calories, setCalories] = useState('');
  const [carbs, setCarbs] = useState('0');
  const [protein, setProtein] = useState('0');
  const [fat, setFat] = useState('0');
  const [saving, setSaving] = useState(false);

  const runEstimation = useCallback(async () => {
    setStatus('analyzing');
    setErrorMsg(null);
    try {
      const result = await estimateFoodFromImage(image.aiDataUrl, aiSettings);
      setName(result.name);
      setCalories(String(result.calories));
      setCarbs(String(result.carbs));
      setProtein(String(result.protein));
      setFat(String(result.fat));
      setNote(result.note);
      setStatus('ready');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI 识别失败，可手动填写或重试');
      setStatus('error');
    }
  }, [image.aiDataUrl, aiSettings]);

  useEffect(() => {
    void runEstimation();
  }, [runEstimation]);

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
        thumbnail: image.thumbnailDataUrl,
        source: 'ai',
        createdAt: Date.now(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 backdrop-blur-xs sm:items-center"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-md flex-col rounded-t-[28px] bg-[#F2F2F7] text-zinc-900 shadow-2xl sm:rounded-[28px]"
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#34C759]" />
            <h2 className="text-lg font-bold tracking-tight text-zinc-900">AI 识图确认</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-200/80 text-zinc-600 transition active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 pb-4">
          <div className="flex items-center gap-3.5 rounded-2xl bg-white p-3">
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
                  <p className="text-xs font-semibold text-[#34C759]">
                    识别完成，可直接微调后入账
                  </p>
                  {note && <p className="text-[11px] text-zinc-500">{note}</p>}
                </>
              )}

              {status === 'error' && (
                <div className="space-y-1.5">
                  <p className="text-xs leading-relaxed text-rose-500">{errorMsg}</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void runEstimation()}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#F2F2F7] px-2.5 py-1 text-[11px] font-medium text-zinc-700 active:scale-95"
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
                        className="rounded-lg bg-[#007AFF]/10 px-2.5 py-1 text-[11px] font-semibold text-[#007AFF] active:scale-95"
                      >
                        去配置 API Key
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="divide-y divide-zinc-100 overflow-hidden rounded-2xl bg-white">
            <label className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="shrink-0 text-sm text-zinc-500">食物名称</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={status === 'analyzing' ? '识别中...' : '输入食物名称'}
                className="w-full text-right text-sm font-medium text-zinc-900 placeholder:text-zinc-300 outline-none"
              />
            </label>

            <label className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="shrink-0 text-sm text-zinc-500">热量 (kcal)</span>
              <input
                type="number"
                min="0"
                required
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
                placeholder="0"
                className="w-28 text-right text-sm font-semibold tabular-nums text-zinc-900 placeholder:text-zinc-300 outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="rounded-2xl bg-white px-3.5 py-2.5">
              <span className="block text-[11px] font-semibold text-[#007AFF]">
                碳水 (g)
              </span>
              <input
                type="number"
                min="0"
                value={carbs}
                onChange={(e) => setCarbs(e.target.value)}
                className="mt-1 w-full text-base font-bold tabular-nums text-zinc-900 outline-none"
              />
            </label>
            <label className="rounded-2xl bg-white px-3.5 py-2.5">
              <span className="block text-[11px] font-semibold text-[#AF52DE]">
                蛋白 (g)
              </span>
              <input
                type="number"
                min="0"
                value={protein}
                onChange={(e) => setProtein(e.target.value)}
                className="mt-1 w-full text-base font-bold tabular-nums text-zinc-900 outline-none"
              />
            </label>
            <label className="rounded-2xl bg-white px-3.5 py-2.5">
              <span className="block text-[11px] font-semibold text-[#FF9500]">
                脂肪 (g)
              </span>
              <input
                type="number"
                min="0"
                value={fat}
                onChange={(e) => setFat(e.target.value)}
                className="mt-1 w-full text-base font-bold tabular-nums text-zinc-900 outline-none"
              />
            </label>
          </div>
        </div>

        <div className="border-t border-black/[0.06] bg-white/80 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-md">
          <button
            type="submit"
            disabled={saving || status === 'analyzing' || !name.trim()}
            className="w-full rounded-2xl bg-[#34C759] py-3.5 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-40"
          >
            {saving ? '保存中...' : '确认记入今日'}
          </button>
        </div>
      </form>
    </div>
  );
}
