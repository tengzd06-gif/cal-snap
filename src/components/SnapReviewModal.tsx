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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/85 backdrop-blur-sm sm:items-center">
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-3xl border border-zinc-800 bg-zinc-900 sm:rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-zinc-800/80 px-5 py-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-400" />
            <h2 className="text-base font-semibold">AI 识图确认</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-800 text-zinc-400 active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Preview + Status */}
          <div className="flex items-center gap-3.5 rounded-2xl border border-zinc-800 bg-zinc-950/70 p-3">
            <img
              src={image.aiDataUrl}
              alt="食物照片"
              className="h-20 w-20 shrink-0 rounded-xl object-cover"
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              {status === 'analyzing' && (
                <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>正在识别食物与估算营养...</span>
                </div>
              )}

              {status === 'ready' && (
                <>
                  <p className="text-xs font-medium text-emerald-400">
                    识别完成，可直接微调后入账
                  </p>
                  {note && <p className="text-[11px] text-zinc-400">{note}</p>}
                </>
              )}

              {status === 'error' && (
                <div className="space-y-1.5">
                  <p className="text-xs leading-relaxed text-rose-400">{errorMsg}</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void runEstimation()}
                      className="inline-flex items-center gap-1 rounded-lg bg-zinc-800 px-2.5 py-1 text-[11px] font-medium text-zinc-200 active:scale-95"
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
                        className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-400 active:scale-95"
                      >
                        去配置 API Key
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Editable Nutrition Fields */}
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs text-zinc-400">食物名称</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={status === 'analyzing' ? '识别中...' : '输入食物名称'}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-zinc-400">热量 (kcal)</span>
              <input
                type="number"
                min="0"
                required
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500"
              />
            </label>

            <div className="grid grid-cols-3 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs text-zinc-400">碳水 (g)</span>
                <input
                  type="number"
                  min="0"
                  value={carbs}
                  onChange={(e) => setCarbs(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-emerald-500"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-zinc-400">蛋白 (g)</span>
                <input
                  type="number"
                  min="0"
                  value={protein}
                  onChange={(e) => setProtein(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-emerald-500"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-zinc-400">脂肪 (g)</span>
                <input
                  type="number"
                  min="0"
                  value={fat}
                  onChange={(e) => setFat(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-emerald-500"
                />
              </label>
            </div>
          </div>
        </div>

        <div className="border-t border-zinc-800/80 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="submit"
            disabled={saving || status === 'analyzing' || !name.trim()}
            className="w-full rounded-2xl bg-emerald-500 py-3.5 text-sm font-semibold text-zinc-950 shadow-lg shadow-emerald-500/20 active:scale-[0.99] disabled:opacity-50"
          >
            {saving ? '保存中...' : '确认记入今日'}
          </button>
        </div>
      </form>
    </div>
  );
}
