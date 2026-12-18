import { useEffect, useState } from 'react';
import { ChevronLeft, Droplets, Sparkles } from 'lucide-react';
import { streamDailyNutritionAnalysis } from '../lib/ai';
import { loadDailyAnalysisCache, saveDailyAnalysisCache } from '../lib/aiContext';
import { computeSugarTargetG, formatNum } from '../lib/nutrition';
import type { AISettings, FoodEntry, MacroTargets } from '../types';
import { EdgeSwipeBack } from './EdgeSwipeBack';

interface NutritionDetailModalProps {
  isOpen: boolean;
  selectedDate: string;
  aiSettings: AISettings;
  targets: MacroTargets;
  foodLogs: FoodEntry[];
  totalIntake: number;
  totalBurn: number;
  totalCarbs: number;
  totalProtein: number;
  totalFat: number;
  totalFiber: number;
  totalSugar: number;
  totalSodium: number;
  totalPotassium: number;
  waterMl: number;
  onClose: () => void;
  onSetWater: (nextMl: number) => Promise<void>;
}

function MicroRow({
  label,
  current,
  target,
  unit,
  barColor,
  warnOver = false,
}: {
  label: string;
  current: number;
  target: number;
  unit: string;
  barColor: string;
  warnOver?: boolean;
}) {
  const pct = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
  const isOver = warnOver && target > 0 && current > target;

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between text-xs">
        <span className="font-medium text-stone-700">{label}</span>
        <span className={`tabular-nums ${isOver ? 'font-semibold text-[#C85A32]' : 'text-stone-500'}`}>
          <strong className={isOver ? 'text-[#C85A32]' : 'text-stone-900'}>
            {formatNum(current)}
          </strong>{' '}
          / {target} {unit}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#ECECEC]">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            isOver ? 'bg-[#C85A32]' : barColor
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function NutritionDetailModal({
  isOpen,
  selectedDate,
  aiSettings,
  targets,
  foodLogs,
  totalIntake,
  totalBurn,
  totalCarbs,
  totalProtein,
  totalFat,
  totalFiber,
  totalSugar,
  totalSodium,
  totalPotassium,
  waterMl,
  onClose,
  onSetWater,
}: NutritionDetailModalProps) {
  const [customWaterInput, setCustomWaterInput] = useState(String(waterMl));
  const [analyzing, setAnalyzing] = useState(false);
  const [streamText, setStreamText] = useState('');
  const [analysisErr, setAnalysisErr] = useState<string | null>(null);

  useEffect(() => {
    setCustomWaterInput(String(waterMl));
  }, [waterMl]);

  useEffect(() => {
    if (!isOpen) return;
    setStreamText(loadDailyAnalysisCache(selectedDate) ?? '');
    setAnalysisErr(null);
  }, [isOpen, selectedDate]);

  if (!isOpen) return null;

  const fiberTarget = targets.fiber ?? 25;
  const sugarTarget = targets.sugar ?? computeSugarTargetG(targets.calories);
  const sodiumTarget = targets.sodiumMg ?? 2000;
  const potassiumTarget = targets.potassiumMg ?? 2000;
  const isSodiumOver = totalSodium > sodiumTarget;
  const waterTargetMl = isSodiumOver ? 2500 : 2000;
  const waterPct = Math.min(100, Math.round((waterMl / waterTargetMl) * 100));

  const handleAnalyze = async () => {
    setAnalyzing(true);
    setAnalysisErr(null);
    setStreamText('');
    try {
      await streamDailyNutritionAnalysis(
        {
          date: selectedDate,
          foodNames: foodLogs.map((f) => f.name),
          intake: totalIntake,
          burn: totalBurn,
          carbs: totalCarbs,
          protein: totalProtein,
          fat: totalFat,
          fiber: totalFiber,
          sodiumMg: totalSodium,
          potassiumMg: totalPotassium,
          waterMl,
          targets: {
            calories: targets.calories,
            carbs: targets.carbs,
            protein: targets.protein,
            fat: targets.fat,
            fiber: fiberTarget,
            sodiumMg: sodiumTarget,
            potassiumMg: potassiumTarget,
            waterMl: waterTargetMl,
          },
        },
        aiSettings,
        (text) => {
          setStreamText(text);
          saveDailyAnalysisCache(selectedDate, text);
        },
      );
    } catch (err) {
      setAnalysisErr(err instanceof Error ? err.message : '分析失败，请检查 AI 配置');
    } finally {
      setAnalyzing(false);
    }
  };

  const applyCustomWater = () => {
    const val = Math.max(0, Math.round(Number(customWaterInput) || 0));
    void onSetWater(val);
  };

  return (
    <EdgeSwipeBack
      onBack={onClose}
      className="fixed inset-0 z-50 flex flex-col bg-[#EDEDED] text-stone-900"
    >
      <div className="mx-auto flex h-full w-full max-w-md flex-col">
        <header className="flex items-center justify-between px-5 pt-[max(1rem,calc(0.5rem+env(safe-area-inset-top)))] pb-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#234E3E] active:opacity-70"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>微营养与饮水详情</span>
          </button>
          <span className="text-[11px] font-medium text-stone-400">{selectedDate}</span>
        </header>

        <div className="flex-1 space-y-3.5 overflow-y-auto px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {/* 1. Micronutrients */}
          <div className="space-y-3.5 rounded-[24px] bg-white p-4 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-stone-700">今日微营养素</span>
              {isSodiumOver && (
                <span className="rounded-full bg-[#FDF3EC] px-2.5 py-0.5 text-[10px] font-semibold text-[#C85A32]">
                  钠已超上限 · 注意补水补钾
                </span>
              )}
            </div>

            <MicroRow
              label={`糖 (理想 ≤5%总热)`}
              current={totalSugar}
              target={sugarTarget}
              unit="g"
              barColor="bg-[#D97745]"
              warnOver
            />
            <MicroRow
              label="钠 (控水肿)"
              current={totalSodium}
              target={sodiumTarget}
              unit="mg"
              barColor="bg-[#D97745]"
              warnOver
            />
            <MicroRow
              label="钾 (平衡钠)"
              current={totalPotassium}
              target={potassiumTarget}
              unit="mg"
              barColor="bg-[#5B8291]"
            />
            <MicroRow
              label="膳食纤维"
              current={totalFiber}
              target={fiberTarget}
              unit="g"
              barColor="bg-[#234E3E]"
            />
          </div>

          {/* 2. Water Management (Quick + Custom ml) */}
          <div className="space-y-3 rounded-[24px] bg-white p-4 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Droplets className="h-4 w-4 text-[#5B8291]" />
                <span className="text-xs font-semibold text-stone-700">今日饮水</span>
              </div>
              <span className="text-sm font-bold tabular-nums text-[#5B8291]">
                {waterMl}{' '}
                <span className="text-xs font-normal text-stone-400">
                  / {waterTargetMl} ml
                </span>
              </span>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-[#ECECEC]">
              <div
                className="h-full rounded-full bg-[#5B8291] transition-all duration-300"
                style={{ width: `${waterPct}%` }}
              />
            </div>

            {isSodiumOver && (
              <p className="text-[11px] text-[#C85A32]">
                因今日钠摄入超过 {sodiumTarget}mg，建议饮水目标自动提升至 {waterTargetMl}ml。
              </p>
            )}

            <div className="grid grid-cols-4 gap-2">
              {[-250, 150, 250, 500].map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() => void onSetWater(Math.max(0, waterMl + delta))}
                  className="rounded-xl bg-[#EDEDED] py-2 text-xs font-semibold tabular-nums text-stone-700 transition active:scale-95"
                >
                  {delta > 0 ? `+${delta}` : delta}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 pt-0.5">
              <div className="flex flex-1 items-center justify-between rounded-xl bg-[#EDEDED] px-3 py-2">
                <span className="text-xs text-stone-400">自定义总量</span>
                <div className="flex items-baseline gap-1">
                  <input
                    type="number"
                    min="0"
                    value={customWaterInput}
                    onChange={(e) => setCustomWaterInput(e.target.value)}
                    className="w-20 bg-transparent text-right text-sm font-bold tabular-nums text-stone-900 outline-none"
                  />
                  <span className="text-xs text-stone-400">ml</span>
                </div>
              </div>
              <button
                type="button"
                onClick={applyCustomWater}
                className="shrink-0 rounded-xl bg-[#5B8291] px-4 py-2 text-xs font-semibold text-white transition active:scale-95"
              >
                应用
              </button>
            </div>
          </div>

          {/* 3. On-demand Streaming AI Daily Analysis */}
          <div className="space-y-3 rounded-[24px] bg-white p-4 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[#234E3E]" />
                <span className="text-xs font-semibold text-stone-700">AI 今日饮食点评</span>
              </div>
              <button
                type="button"
                disabled={analyzing}
                onClick={() => void handleAnalyze()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#234E3E] px-3.5 py-1.5 text-xs font-semibold text-white transition active:scale-95 disabled:opacity-60"
              >
                {analyzing ? (
                  <>
                    <span className="h-2 w-2 animate-ping rounded-full bg-white/80" />
                    <span>思考中</span>
                  </>
                ) : (
                  <span>{streamText ? '重新分析' : 'AI 分析今日'}</span>
                )}
              </button>
            </div>

            {analyzing && !streamText ? (
              <div className="space-y-2.5 rounded-2xl bg-[#EDEDED] p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-[#234E3E]">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#234E3E] opacity-50" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#234E3E]" />
                  </span>
                  <span className="animate-pulse">正在结合今日营养数据思考...</span>
                </div>
                <div className="space-y-2 pt-1">
                  <div className="h-2.5 w-4/5 animate-pulse rounded-full bg-[#E5E5E5]" />
                  <div className="h-2.5 w-full animate-pulse rounded-full bg-[#E5E5E5]" />
                  <div className="h-2.5 w-3/4 animate-pulse rounded-full bg-[#E5E5E5]" />
                </div>
              </div>
            ) : streamText ? (
              <div className="rounded-2xl bg-[#EDEDED] p-3.5">
                <p className="whitespace-pre-line text-xs leading-relaxed text-stone-700">
                  {streamText}
                  {analyzing && (
                    <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse rounded-xs bg-[#234E3E] align-middle" />
                  )}
                </p>
              </div>
            ) : analysisErr ? (
              <p className="text-xs text-[#C85A32]">{analysisErr}</p>
            ) : (
              <p className="text-xs leading-relaxed text-stone-400">
                点击右上角「AI 分析今日」，将结合今日已吃食物、三大营养素、钠钾纤维与饮水流式给出下一餐微调建议。
              </p>
            )}
          </div>
        </div>
      </div>
    </EdgeSwipeBack>
  );
}
