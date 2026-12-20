import { useEffect, useState } from 'react';
import { ChevronLeft, Droplets, Sparkles } from 'lucide-react';
import { streamDailyNutritionAnalysis } from '../lib/ai';
import { MarkdownText } from './MarkdownText';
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
        <span className="font-bold text-ink">{label}</span>
        <span className="tabular-nums text-muted">
          <strong className={`font-black ${isOver ? 'text-stamp' : 'text-ink'}`}>
            {formatNum(current)}
          </strong>{' '}
          / {target} {unit}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-track">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            isOver ? 'bg-stamp' : barColor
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
      className="fixed inset-0 z-50 flex flex-col bg-paper text-ink"
    >
      <div className="mx-auto flex h-full w-full max-w-md flex-col">
        <header className="flex items-center justify-between px-5 pt-[max(1rem,calc(0.5rem+env(safe-area-inset-top)))] pb-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[36px] items-center gap-0.5 rounded-full border-[1.5px] border-ink bg-ticket py-1 pr-3 pl-2 text-xs font-bold text-ink transition duration-150 active:scale-[0.97]"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>返回</span>
          </button>
          <span className="text-[16px] font-black text-ink">微营养与饮水</span>
          <span className="text-xs font-semibold tabular-nums text-muted">{selectedDate.slice(5)}</span>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {/* 1. Micronutrients Ticket */}
          <div className="space-y-3.5 rounded-ticket border-2 border-ink bg-ticket p-4 shadow-ticket">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[15px] font-black text-ink">
                <span aria-hidden="true" className="h-2.5 w-2.5 bg-stamp" />
                <span>今日微营养素</span>
              </span>
              {isSodiumOver && (
                <span className="rotate-[4deg] rounded-stamp border-[1.5px] border-stamp px-2 py-0.5 text-xs font-extrabold text-stamp">
                  钠超上限
                </span>
              )}
            </div>

            <MicroRow
              label="糖 (理想 ≤5%总热)"
              current={totalSugar}
              target={sugarTarget}
              unit="g"
              barColor="bg-yolk"
              warnOver
            />
            <MicroRow
              label="钠 (控水肿)"
              current={totalSodium}
              target={sodiumTarget}
              unit="mg"
              barColor="bg-stamp"
              warnOver
            />
            <MicroRow
              label="钾 (平衡钠)"
              current={totalPotassium}
              target={potassiumTarget}
              unit="mg"
              barColor="bg-fat"
            />
            <MicroRow
              label="膳食纤维"
              current={totalFiber}
              target={fiberTarget}
              unit="g"
              barColor="bg-ink"
            />
          </div>

          {/* 2. Water Management */}
          <div className="space-y-3 rounded-meal border-[1.5px] border-line bg-ticket p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Droplets className="h-4 w-4 text-fat" />
                <span className="text-[15px] font-black text-ink">今日饮水</span>
              </div>
              <span className="text-[20px] font-black tabular-nums text-ink">
                {waterMl}{' '}
                <span className="text-xs font-semibold text-muted">/ {waterTargetMl} ml</span>
              </span>
            </div>

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-track">
              <div
                className="h-full rounded-full bg-fat transition-all duration-300"
                style={{ width: `${waterPct}%` }}
              />
            </div>

            {isSodiumOver && (
              <p className="text-xs font-bold text-stamp">
                今日钠摄入超过 {sodiumTarget}mg，建议饮水提升至 {waterTargetMl}ml。
              </p>
            )}

            <div className="grid grid-cols-4 gap-2">
              {[-250, 150, 250, 500].map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() => void onSetWater(Math.max(0, waterMl + delta))}
                  className="min-h-[40px] rounded-inner border-[1.5px] border-line bg-paper text-xs font-bold tabular-nums text-ink transition duration-150 active:scale-[0.97]"
                >
                  {delta > 0 ? `+${delta}` : delta}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 pt-0.5">
              <div className="flex flex-1 items-center justify-between rounded-inner border-[1.5px] border-line bg-ticket px-3 py-2">
                <span className="text-xs font-medium text-muted">自定义</span>
                <div className="flex items-baseline gap-1">
                  <input
                    type="number"
                    min="0"
                    value={customWaterInput}
                    onChange={(e) => setCustomWaterInput(e.target.value)}
                    className="w-20 bg-transparent text-right text-[20px] font-black tabular-nums text-ink outline-none"
                  />
                  <span className="text-xs font-semibold text-muted">ml</span>
                </div>
              </div>
              <button
                type="button"
                onClick={applyCustomWater}
                className="min-h-[46px] shrink-0 rounded-full border-2 border-ink bg-stamp px-5 py-2 text-xs font-extrabold text-white shadow-btn transition duration-150 active:scale-[0.97]"
              >
                应用
              </button>
            </div>
          </div>

          {/* 3. Streaming AI Daily Analysis */}
          <div className="space-y-3 rounded-meal border-[1.5px] border-line bg-ticket p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-stamp" />
                <span className="text-[15px] font-black text-ink">AI 今日饮食点评</span>
              </div>
              <button
                type="button"
                disabled={analyzing}
                onClick={() => void handleAnalyze()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border-2 border-ink bg-stamp px-4 py-1.5 text-xs font-extrabold text-white shadow-btn transition duration-150 active:scale-[0.97] disabled:opacity-60"
              >
                {analyzing ? (
                  <>
                    <span className="h-2 w-2 rounded-full bg-white animate-[cursor-blink_0.9s_infinite]" />
                    <span>思考中</span>
                  </>
                ) : (
                  <span>{streamText ? '重新分析' : 'AI 分析今日'}</span>
                )}
              </button>
            </div>

            {analyzing && !streamText ? (
              <div className="space-y-2 rounded-inner border-[1.5px] border-line bg-paper/60 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-ink">
                  <span className="h-2.5 w-2.5 rounded-full bg-stamp animate-[cursor-blink_0.9s_infinite]" />
                  <span>正在结合今日营养数据思考...</span>
                </div>
              </div>
            ) : streamText ? (
              <div className="rounded-inner border-[1.5px] border-line bg-paper/40 p-3.5">
                <MarkdownText text={streamText} />
                {analyzing && (
                  <span className="ml-1 inline-block h-3.5 w-2 align-middle bg-stamp animate-[cursor-blink_0.9s_steps(1,end)_infinite]" />
                )}
              </div>
            ) : analysisErr ? (
              <p className="text-xs font-bold text-stamp">{analysisErr}</p>
            ) : (
              <p className="text-xs leading-relaxed text-muted">
                点击右上角「AI 分析今日」，将结合今日已吃食物、三大营养素、钠钾纤维与饮水流式给出下一餐微调建议。
              </p>
            )}
          </div>
        </div>
      </div>
    </EdgeSwipeBack>
  );
}
