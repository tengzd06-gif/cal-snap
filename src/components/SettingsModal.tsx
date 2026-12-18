import { useEffect, useState, type ChangeEvent } from 'react';
import {
  Activity,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Cpu,
  Database,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ScanFace,
  ShieldCheck,
  Sparkles,
  Upload,
  User,
} from 'lucide-react';
import type {
  ActivityLevel,
  AISettings,
  BackupPayload,
  Gender,
  MacroTargets,
  ProviderPresetId,
} from '../types';
import { testAIConnection } from '../lib/ai';
import { isPlatformBiometricsSupported, registerBiometricLock } from '../lib/biometrics';
import { exportAllLogs, replaceAllLogs } from '../lib/db';
import { computeSugarTargetG } from '../lib/nutrition';
import type { StreakSummary } from '../lib/streak';
import { EdgeSwipeBack } from './EdgeSwipeBack';
import { MedalGalleryView } from './MedalGalleryView';
import { StreakCard } from './StreakCard';
import {
  PROVIDER_PRESETS,
  getTodayDateString,
  loadAIUsage,
  loadPrivacyLock,
  resetAIUsage,
  saveAIPrices,
  saveAISettings,
  saveMacroTargets,
  savePrivacyLock,
  saveUserWeight,
  type AIUsageStats,
  type PrivacyLockConfig,
} from '../lib/storage';
import { calculateGoalBudget } from '../lib/tdee';

interface SettingsModalProps {
  isOpen: boolean;
  initialSettings: AISettings;
  initialTargets: MacroTargets;
  initialWeightKg: number;
  streakSummary: StreakSummary;
  onJumpToDate: (date: string) => void;
  onClose: () => void;
  onSave: (settings: AISettings, targets: MacroTargets, weightKg: number) => void;
  onRestored: () => void;
}

type SettingsView = 'menu' | 'medals' | 'profile' | 'ai' | 'usage' | 'backup' | 'lock' | 'guide' | 'about';

interface ModelPricePreset {
  id: string;
  label: string;
  inputCny: number;
  outputCny: number;
  note: string;
}

const MODEL_PRICE_PRESETS: ModelPricePreset[] = [
  { id: 'free', label: '免费额度', inputCny: 0, outputCny: 0, note: 'Google AI Studio / 免费版模型' },
  { id: 'gemini_flash', label: 'Gemini Flash', inputCny: 1.1, outputCny: 4.4, note: '官方约 ¥1.1 / ¥4.4 每百万' },
  { id: 'qwen_vl', label: 'Qwen-VL-72B', inputCny: 4.13, outputCny: 4.13, note: '硅基流动约 ¥4.13 / 百万' },
  { id: 'glm', label: 'GLM 系列', inputCny: 5, outputCny: 5, note: '智谱官方约 ¥5~10 / 百万' },
  { id: 'gpt4o', label: 'GPT-4o', inputCny: 18, outputCny: 72, note: '旗舰多模态约 ¥18 / ¥72' },
];

function inferModelPricePreset(modelName: string): ModelPricePreset {
  const m = modelName.toLowerCase();
  if (!m.trim() || m.includes('free') || m.includes('7b')) {
    return MODEL_PRICE_PRESETS[0];
  }
  if (m.includes('gemini') && m.includes('pro')) {
    return { id: 'gemini_pro', label: 'Gemini Pro', inputCny: 9, outputCny: 72, note: '官方约 ¥9 / ¥72 每百万' };
  }
  if (m.includes('gemini')) return MODEL_PRICE_PRESETS[1];
  if (m.includes('qwen')) return MODEL_PRICE_PRESETS[2];
  if (m.includes('glm')) return MODEL_PRICE_PRESETS[3];
  if (m.includes('4o-mini') || m.includes('mini') || m.includes('deepseek')) {
    return { id: 'light', label: '轻量/DeepSeek', inputCny: 1.5, outputCny: 6, note: '轻量模型约 ¥1~2 / ¥4~8' };
  }
  if (m.includes('gpt-4') || m.includes('claude')) return MODEL_PRICE_PRESETS[4];
  return MODEL_PRICE_PRESETS[3];
}

const VIEW_TITLES: Record<SettingsView, string> = {
  menu: '我的',
  medals: '勋章陈列馆',
  profile: '身体档案与目标',
  ai: 'AI 识图引擎',
  usage: 'AI 用量统计',
  backup: '本地数据与备份',
  lock: '隐私锁',
  guide: '使用指南与教程',
  about: '关于拍卡',
};

export function SettingsModal({
  isOpen,
  initialSettings,
  initialTargets,
  initialWeightKg,
  streakSummary,
  onJumpToDate,
  onClose,
  onSave,
  onRestored,
}: SettingsModalProps) {
  const [view, setView] = useState<SettingsView>('menu');
  const [settings, setSettings] = useState<AISettings>(initialSettings);
  const [targets, setTargets] = useState<MacroTargets>(initialTargets);
  const [showKey, setShowKey] = useState(false);
  const [showTdee, setShowTdee] = useState(false);

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);

  const [usage, setUsage] = useState<AIUsageStats>(() => loadAIUsage());
  const [lockConfig, setLockConfig] = useState<PrivacyLockConfig>(() => loadPrivacyLock());
  const [pinDraft, setPinDraft] = useState(() => loadPrivacyLock().pin);
  const [lockMsg, setLockMsg] = useState<string | null>(null);
  const [bioSupported, setBioSupported] = useState<boolean | null>(null);
  const [bioLoading, setBioLoading] = useState(false);

  const [logCounts, setLogCounts] = useState({ food: 0, exercise: 0, weight: 0 });
  const [backupMsg, setBackupMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [gender, setGender] = useState<Gender>('male');
  const [ageInput, setAgeInput] = useState('26');
  const [heightInput, setHeightInput] = useState('175');
  const [weightInput, setWeightInput] = useState(String(initialWeightKg));
  const [activity, setActivity] = useState<ActivityLevel>('moderate');

  const [targetWeightInput, setTargetWeightInput] = useState(() =>
    String(Math.max(40, initialWeightKg)),
  );
  const [targetWeeksInput, setTargetWeeksInput] = useState('12');

  const age = Math.max(12, Number(ageInput) || 25);
  const heightCm = Math.max(100, Number(heightInput) || 170);
  const weightKg = Math.min(300, Math.max(30, Number(weightInput) || 68));
  const targetWeightKg = Math.min(300, Math.max(30, Number(targetWeightInput) || weightKg));
  const targetWeeks = Math.max(1, Math.round(Number(targetWeeksInput) || 12));

  useEffect(() => {
    if (!isOpen) return;
    setView('menu');
    setUsage(loadAIUsage());
    const currentLock = loadPrivacyLock();
    setLockConfig(currentLock);
    setPinDraft(currentLock.pin);
    void isPlatformBiometricsSupported().then(setBioSupported);
    void exportAllLogs().then(({ foodLogs, exerciseLogs, weightLogs }) => {
      setLogCounts({
        food: foodLogs.length,
        exercise: exerciseLogs.length,
        weight: weightLogs.length,
      });
    });
  }, [isOpen]);

  if (!isOpen) return null;

  const activePreset =
    PROVIDER_PRESETS.find((p) => p.id === settings.presetId) ?? PROVIDER_PRESETS[3];

  const tdeeResult = calculateGoalBudget(
    {
      gender,
      age: Math.max(12, age || 25),
      heightCm: Math.max(100, heightCm || 170),
      weightKg: Math.max(30, weightKg || 65),
      activity,
    },
    targetWeightKg,
    targetWeeks,
  );

  const totalMacroKcal = Math.max(
    1,
    targets.carbs * 4 + targets.protein * 4 + targets.fat * 9,
  );
  const carbsPct = Math.round(((targets.carbs * 4) / totalMacroKcal) * 100);
  const proteinPct = Math.round(((targets.protein * 4) / totalMacroKcal) * 100);
  const fatPct = Math.max(0, 100 - carbsPct - proteinPct);

  const hasApiKey = settings.apiKey.trim().length > 0;
  const totalRecords = logCounts.food + logCounts.exercise + logCounts.weight;

  const todayTokens = usage.todayPromptTokens + usage.todayCompletionTokens;
  const monthTokens = usage.monthPromptTokens + usage.monthCompletionTokens;
  const totalTokens = usage.totalPromptTokens + usage.totalCompletionTokens;
  const inputPrice = usage.inputPricePerMillionCny ?? usage.pricePerMillionCny;
  const outputPrice = usage.outputPricePerMillionCny ?? usage.pricePerMillionCny;
  const monthInCost = (usage.monthPromptTokens / 1_000_000) * inputPrice;
  const monthOutCost = (usage.monthCompletionTokens / 1_000_000) * outputPrice;
  const monthCostCny = monthInCost + monthOutCost;
  const totalCostCny =
    (usage.totalPromptTokens / 1_000_000) * inputPrice +
    (usage.totalCompletionTokens / 1_000_000) * outputPrice;
  const inferredPreset = inferModelPricePreset(settings.model);

  const formatTokenCount = (n: number) => {
    if (n >= 10000) return `${(n / 1000).toFixed(1)}k`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
    return String(n);
  };

  const usageMenuSummary = `本月 ${usage.monthCount} 次 · ${formatTokenCount(monthTokens)}${
    inputPrice > 0 || outputPrice > 0 ? ` ≈ ¥${monthCostCny.toFixed(2)}` : ''
  }`;

  const persistProfileAndAI = (closeAfter = false) => {
    const cleanedSettings: AISettings = {
      ...settings,
      baseUrl: settings.baseUrl.trim().replace(/\/+$/, ''),
      apiKey: settings.apiKey.trim(),
      model: settings.model.trim(),
    };
    const cleanedTargets: MacroTargets = {
      calories: Math.max(500, Math.round(Number(targets.calories) || 2000)),
      carbs: Math.max(0, Math.round(Number(targets.carbs) || 0)),
      protein: Math.max(0, Math.round(Number(targets.protein) || 0)),
      fat: Math.max(0, Math.round(Number(targets.fat) || 0)),
      fiber: Math.max(0, Math.round(Number(targets.fiber ?? 25) || 0)),
      sugar: Math.max(0, Math.round(Number(targets.sugar ?? computeSugarTargetG(targets.calories)) || 0)),
      sodiumMg: Math.max(0, Math.round(Number(targets.sodiumMg ?? 2000) || 0)),
      potassiumMg: Math.max(0, Math.round(Number(targets.potassiumMg ?? 2000) || 0)),
    };
    const cleanedWeight = Math.min(300, Math.max(30, Number(weightKg) || 68));
    saveAISettings(cleanedSettings);
    saveMacroTargets(cleanedTargets);
    saveUserWeight(cleanedWeight);
    onSave(cleanedSettings, cleanedTargets, cleanedWeight);
    if (closeAfter) onClose();
  };

  const handleApplyTdee = () => {
    setTargets(tdeeResult.targets);
    setShowTdee(false);
  };

  const handlePresetChange = (presetId: ProviderPresetId) => {
    const preset = PROVIDER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setTestResult(null);
    setSettings((prev) => ({
      ...prev,
      presetId,
      baseUrl: preset.id === 'custom' ? prev.baseUrl : preset.baseUrl,
      model: preset.id === 'custom' ? prev.model : preset.defaultModel,
    }));
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const msg = await testAIConnection(settings);
      setTestResult({ ok: true, text: msg });
    } catch (err) {
      setTestResult({
        ok: false,
        text: err instanceof Error ? err.message : '连接失败',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleExport = async () => {
    try {
      const { foodLogs, exerciseLogs, weightLogs, waterLogs } = await exportAllLogs();
      const payload: BackupPayload = {
        version: 1,
        exportedAt: new Date().toISOString(),
        settings,
        targets,
        foodLogs,
        exerciseLogs,
        weightLogs,
        waterLogs,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `calsnap-backup-${getTodayDateString()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupMsg({
        type: 'ok',
        text: `已导出 ${foodLogs.length} 条饮食、${exerciseLogs.length} 条运动与 ${weightLogs.length} 条体重`,
      });
    } catch {
      setBackupMsg({ type: 'err', text: '导出失败，请重试' });
    }
  };

  const handleImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<BackupPayload>;
      if (
        parsed.version !== 1 ||
        !Array.isArray(parsed.foodLogs) ||
        !Array.isArray(parsed.exerciseLogs)
      ) {
        setBackupMsg({ type: 'err', text: '备份文件格式无效' });
        return;
      }

      if (parsed.settings) {
        setSettings(parsed.settings);
        saveAISettings(parsed.settings);
      }
      if (parsed.targets) {
        setTargets(parsed.targets);
        saveMacroTargets(parsed.targets);
      }
      await replaceAllLogs(
        parsed.foodLogs,
        parsed.exerciseLogs,
        parsed.weightLogs ?? [],
        parsed.waterLogs ?? [],
      );
      setLogCounts({
        food: parsed.foodLogs.length,
        exercise: parsed.exerciseLogs.length,
        weight: parsed.weightLogs?.length ?? 0,
      });
      onRestored();
      setBackupMsg({
        type: 'ok',
        text: `已恢复 ${parsed.foodLogs.length} 条饮食与 ${parsed.exerciseLogs.length} 条运动记录`,
      });
    } catch {
      setBackupMsg({ type: 'err', text: '解析 JSON 失败，请检查文件' });
    }
  };

  const handleSaveLock = (enabled: boolean) => {
    if (enabled && !/^\d{4}$/.test(pinDraft)) {
      setLockMsg('请输入 4 位纯数字密码');
      return;
    }
    const next: PrivacyLockConfig = enabled
      ? {
          enabled: true,
          pin: pinDraft,
          biometricEnabled: lockConfig.biometricEnabled,
          biometricCredentialId: lockConfig.biometricCredentialId,
        }
      : {
          enabled: false,
          pin: '',
          biometricEnabled: false,
          biometricCredentialId: '',
        };
    savePrivacyLock(next);
    setLockConfig(next);
    if (!enabled) setPinDraft('');
    setLockMsg(enabled ? '隐私锁已开启，下次打开生效' : '隐私锁已关闭');
  };

  const handleToggleBiometric = async (enable: boolean) => {
    if (!enable) {
      const next: PrivacyLockConfig = {
        ...lockConfig,
        biometricEnabled: false,
        biometricCredentialId: '',
      };
      savePrivacyLock(next);
      setLockConfig(next);
      setLockMsg('已关闭面容 / 生物识别解锁');
      return;
    }

    if (!/^\d{4}$/.test(pinDraft)) {
      setLockMsg('请先在上方输入 4 位数字备用密码');
      return;
    }

    setBioLoading(true);
    setLockMsg(null);
    try {
      const credentialId = await registerBiometricLock();
      const next: PrivacyLockConfig = {
        enabled: true,
        pin: pinDraft,
        biometricEnabled: true,
        biometricCredentialId: credentialId,
      };
      savePrivacyLock(next);
      setLockConfig(next);
      setLockMsg('已开启 Face ID / 生物识别解锁（支持 4 位密码兜底）');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '未能完成生物识别绑定';
      if (msg.includes('NotAllowedError') || msg.toLowerCase().includes('cancel')) {
        setLockMsg('已取消面容识别绑定');
      } else {
        setLockMsg(msg);
      }
    } finally {
      setBioLoading(false);
    }
  };

  if (!isOpen) return null;

  const isSubView = view !== 'menu';

  const headerAndContent = (
    <div className="mx-auto flex h-full w-full max-w-md flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-5 pt-[max(1rem,calc(0.5rem+env(safe-area-inset-top)))] pb-3">
        {!isSubView ? (
          <h2 className="text-[22px] font-bold tracking-tight text-stone-900">
            {VIEW_TITLES[view]}
          </h2>
        ) : (
          <button
            type="button"
            onClick={() => setView('menu')}
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#234E3E] active:opacity-70"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>{VIEW_TITLES[view]}</span>
          </button>
        )}
      </header>

      <div
        className={`flex-1 space-y-4 overflow-y-auto px-5 py-2 ${
          isSubView ? 'pb-[max(2rem,env(safe-area-inset-bottom))]' : 'pb-24'
        }`}
      >
          {view === 'menu' && (
            <>
              <StreakCard
                summary={streakSummary}
                onJumpToDate={(date) => {
                  onJumpToDate(date);
                  onClose();
                }}
                onOpenMedals={() => setView('medals')}
              />

              {/* Group 1: Core Profile & AI */}
              <div className="divide-y divide-[#ECECEC] overflow-hidden rounded-[22px] border border-[#E5E5E5] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                <MenuRow
                  icon={<User className="h-4 w-4 text-[#234E3E]" />}
                  title="身体档案与目标"
                  summary={`${weightKg}kg · ${targets.calories} kcal`}
                  onClick={() => setView('profile')}
                />
                <MenuRow
                  icon={<Cpu className="h-4 w-4 text-[#234E3E]" />}
                  title="AI 识图引擎"
                  summary={hasApiKey ? `已就绪 · ${settings.model}` : '待配置'}
                  summaryHighlight={!hasApiKey}
                  onClick={() => setView('ai')}
                />
                <MenuRow
                  icon={<Activity className="h-4 w-4 text-[#5B8291]" />}
                  title="AI 用量统计"
                  summary={usageMenuSummary}
                  onClick={() => setView('usage')}
                />
              </div>

              {/* Group 2: Data & Privacy */}
              <div className="divide-y divide-[#ECECEC] overflow-hidden rounded-[22px] border border-[#E5E5E5] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                <MenuRow
                  icon={<Database className="h-4 w-4 text-stone-600" />}
                  title="本地数据与备份"
                  summary={`共 ${totalRecords} 条`}
                  onClick={() => setView('backup')}
                />
                <MenuRow
                  icon={<Lock className="h-4 w-4 text-[#D97745]" />}
                  title="隐私锁"
                  summary={lockConfig.enabled ? '已开启' : '未开启'}
                  onClick={() => {
                    setLockMsg(null);
                    setView('lock');
                  }}
                />
              </div>

              {/* Group 3: Help & About */}
              <div className="divide-y divide-[#ECECEC] overflow-hidden rounded-[22px] border border-[#E5E5E5] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                <MenuRow
                  icon={<BookOpen className="h-4 w-4 text-[#234E3E]" />}
                  title="使用指南与 API 教程"
                  onClick={() => setView('guide')}
                />
                <MenuRow
                  icon={<ShieldCheck className="h-4 w-4 text-[#D97745]" />}
                  title="关于拍卡"
                  summary="v1.2"
                  onClick={() => setView('about')}
                />
              </div>
            </>
          )}

          {view === 'profile' && (
            <div className="space-y-4">
              {/* Scientific Offline TDEE & Goal Rate Calculator */}
              <div className="rounded-[24px] border border-[#E5E5E5] bg-white p-4 shadow-[0_2px_10px_rgba(0,0,0,0.025)] space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Calculator className="h-4 w-4 text-[#234E3E]" />
                    <span className="text-sm font-bold text-stone-900">科学预算推算（离线）</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowTdee((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#EDEDED] px-3 py-1 text-xs font-semibold text-[#234E3E]"
                  >
                    <span>{showTdee ? '收起' : '调整档案重算'}</span>
                    {showTdee ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                <div className="space-y-1.5 rounded-2xl bg-[#EDEDED] p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#234E3E]">
                      {weightKg}kg → {targetWeightKg}kg · {targetWeeks}周
                    </span>
                    <span className="text-[11px] tabular-nums text-stone-500">
                      TDEE {tdeeResult.tdee} kcal · 每日 {tdeeResult.dailyDelta >= 0 ? `+${tdeeResult.dailyDelta}` : tdeeResult.dailyDelta} kcal
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-600">
                    推算每日预算：<strong className="text-stone-900">{tdeeResult.targets.calories} kcal</strong>（碳 {tdeeResult.targets.carbs}g · 蛋 {tdeeResult.targets.protein}g · 脂 {tdeeResult.targets.fat}g）
                  </p>
                  {tdeeResult.safetyWarning && (
                    <p className="rounded-xl bg-[#FDF3EC] px-2.5 py-1.5 text-[11px] font-medium text-[#C85A32]">
                      ⚠️ {tdeeResult.safetyWarning}
                    </p>
                  )}
                </div>

                {showTdee && (
                  <div className="space-y-3 rounded-2xl bg-[#EDEDED] p-3.5">
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="block space-y-1">
                        <span className="text-[11px] text-stone-500">目标体重 (kg)</span>
                        <input
                          type="number"
                          step="0.1"
                          value={targetWeightInput}
                          onChange={(e) => setTargetWeightInput(e.target.value)}
                          className="w-full rounded-xl bg-white px-3 py-2 text-xs font-semibold outline-none"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] text-stone-500">期望周期 (周)</span>
                        <input
                          type="number"
                          min="1"
                          value={targetWeeksInput}
                          onChange={(e) => setTargetWeeksInput(e.target.value)}
                          className="w-full rounded-xl bg-white px-3 py-2 text-xs font-semibold outline-none"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] text-stone-500">性别</span>
                        <select
                          value={gender}
                          onChange={(e) => setGender(e.target.value as Gender)}
                          className="w-full rounded-xl bg-white px-3 py-2 text-xs font-medium outline-none"
                        >
                          <option value="male">男</option>
                          <option value="female">女</option>
                        </select>
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] text-stone-500">年龄</span>
                        <input
                          type="number"
                          value={ageInput}
                          onChange={(e) => setAgeInput(e.target.value)}
                          className="w-full rounded-xl bg-white px-3 py-2 text-xs font-medium outline-none"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] text-stone-500">身高 (cm)</span>
                        <input
                          type="number"
                          value={heightInput}
                          onChange={(e) => setHeightInput(e.target.value)}
                          className="w-full rounded-xl bg-white px-3 py-2 text-xs font-medium outline-none"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] text-stone-500">当前体重 (kg)</span>
                        <input
                          type="number"
                          step="0.1"
                          value={weightInput}
                          onChange={(e) => setWeightInput(e.target.value)}
                          className="w-full rounded-xl bg-white px-3 py-2 text-xs font-medium outline-none"
                        />
                      </label>
                    </div>

                    <label className="block space-y-1">
                      <span className="text-[11px] text-stone-500">日常活动水平</span>
                      <select
                        value={activity}
                        onChange={(e) => setActivity(e.target.value as ActivityLevel)}
                        className="w-full rounded-xl bg-white px-3 py-2 text-xs font-medium outline-none"
                      >
                        <option value="sedentary">久坐少动</option>
                        <option value="light">轻度 (每周1-3练)</option>
                        <option value="moderate">中度 (每周3-5练)</option>
                        <option value="active">活跃 (每周6-7练)</option>
                        <option value="very_active">高强度运动</option>
                      </select>
                    </label>

                    <button
                      type="button"
                      onClick={handleApplyTdee}
                      className="w-full rounded-xl bg-[#234E3E] py-2.5 text-xs font-semibold text-white active:scale-[0.99]"
                    >
                      应用推算预算到下方 ({tdeeResult.targets.calories} kcal)
                    </button>
                  </div>
                )}
              </div>

              <div className="rounded-[24px] border border-[#E5E5E5] bg-white p-4 shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                <div>
                  <p className="text-[11px] text-stone-400">当前每日执行预算</p>
                  <p className="text-2xl font-bold tabular-nums text-[#234E3E]">
                    {targets.calories}{' '}
                    <span className="text-xs font-normal text-stone-400">kcal</span>
                  </p>
                </div>

                <div className="mt-3.5 space-y-1.5">
                  <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#ECECEC]">
                    <div className="bg-[#5B8291]" style={{ width: `${carbsPct}%` }} />
                    <div className="bg-[#234E3E]" style={{ width: `${proteinPct}%` }} />
                    <div className="bg-[#D97745]" style={{ width: `${fatPct}%` }} />
                  </div>
                  <div className="flex justify-between text-[11px] tabular-nums">
                    <span className="text-[#5B8291]">碳水 {carbsPct}%</span>
                    <span className="text-[#234E3E]">蛋白 {proteinPct}%</span>
                    <span className="text-[#D97745]">脂肪 {fatPct}%</span>
                  </div>
                </div>

                <div className="mt-4 divide-y divide-[#ECECEC] border-t border-[#ECECEC]">
                  <label className="flex items-center justify-between py-3">
                    <span className="text-xs text-stone-500">当前体重 (kg)</span>
                    <input
                      type="number"
                      step="0.1"
                      value={weightInput}
                      onChange={(e) => setWeightInput(e.target.value)}
                      className="w-24 text-right text-sm font-semibold tabular-nums outline-none"
                    />
                  </label>
                  <label className="flex items-center justify-between py-3">
                    <span className="text-xs text-stone-500">每日热量 (kcal)</span>
                    <input
                      type="number"
                      value={targets.calories}
                      onChange={(e) =>
                        setTargets({ ...targets, calories: Number(e.target.value) })
                      }
                      className="w-24 text-right text-sm font-semibold tabular-nums outline-none"
                    />
                  </label>
                  <div className="grid grid-cols-3 gap-2 pt-3">
                    <label className="rounded-xl bg-[#EDEDED] px-3 py-2">
                      <span className="block text-[10px] font-semibold text-[#5B8291]">
                        碳水 (g)
                      </span>
                      <input
                        type="number"
                        value={targets.carbs}
                        onChange={(e) =>
                          setTargets({ ...targets, carbs: Number(e.target.value) })
                        }
                        className="mt-0.5 w-full bg-transparent text-sm font-bold tabular-nums outline-none"
                      />
                    </label>
                    <label className="rounded-xl bg-[#EDEDED] px-3 py-2">
                      <span className="block text-[10px] font-semibold text-[#234E3E]">
                        蛋白 (g)
                      </span>
                      <input
                        type="number"
                        value={targets.protein}
                        onChange={(e) =>
                          setTargets({ ...targets, protein: Number(e.target.value) })
                        }
                        className="mt-0.5 w-full bg-transparent text-sm font-bold tabular-nums outline-none"
                      />
                    </label>
                    <label className="rounded-xl bg-[#EDEDED] px-3 py-2">
                      <span className="block text-[10px] font-semibold text-[#D97745]">
                        脂肪 (g)
                      </span>
                      <input
                        type="number"
                        value={targets.fat}
                        onChange={(e) =>
                          setTargets({ ...targets, fat: Number(e.target.value) })
                        }
                        className="mt-0.5 w-full bg-transparent text-sm font-bold tabular-nums outline-none"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <label className="rounded-xl bg-[#EDEDED] px-3 py-2">
                      <span className="block text-[10px] font-medium text-stone-500">
                        钠上限 (mg)
                      </span>
                      <input
                        type="number"
                        value={targets.sodiumMg ?? 2000}
                        onChange={(e) =>
                          setTargets({ ...targets, sodiumMg: Number(e.target.value) })
                        }
                        className="mt-0.5 w-full bg-transparent text-sm font-bold tabular-nums outline-none"
                      />
                    </label>
                    <label className="rounded-xl bg-[#EDEDED] px-3 py-2">
                      <span className="block text-[10px] font-medium text-stone-500">
                        钾目标 (mg)
                      </span>
                      <input
                        type="number"
                        value={targets.potassiumMg ?? 2000}
                        onChange={(e) =>
                          setTargets({ ...targets, potassiumMg: Number(e.target.value) })
                        }
                        className="mt-0.5 w-full bg-transparent text-sm font-bold tabular-nums outline-none"
                      />
                    </label>
                    <label className="rounded-xl bg-[#EDEDED] px-3 py-2">
                      <span className="block text-[10px] font-medium text-stone-500">
                        纤维 (g)
                      </span>
                      <input
                        type="number"
                        value={targets.fiber ?? 25}
                        onChange={(e) =>
                          setTargets({ ...targets, fiber: Number(e.target.value) })
                        }
                        className="mt-0.5 w-full bg-transparent text-sm font-bold tabular-nums outline-none"
                      />
                    </label>
                    <label className="rounded-xl bg-[#EDEDED] px-3 py-2">
                      <span className="block text-[10px] font-medium text-stone-500">
                        糖上限 (g · 5%热量)
                      </span>
                      <input
                        type="number"
                        step="0.1"
                        value={targets.sugar ?? computeSugarTargetG(targets.calories)}
                        onChange={(e) =>
                          setTargets({ ...targets, sugar: Number(e.target.value) })
                        }
                        className="mt-0.5 w-full bg-transparent text-sm font-bold tabular-nums outline-none"
                      />
                    </label>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  persistProfileAndAI(false);
                  setView('menu');
                }}
                className="w-full rounded-2xl bg-[#234E3E] py-3.5 text-sm font-semibold text-white active:scale-[0.99]"
              >
                保存档案与目标
              </button>
            </div>
          )}

          {view === 'ai' && (
            <div className="space-y-4">
              <div className="space-y-3 rounded-[24px] border border-[#E5E5E5] bg-white p-4 shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                <label className="flex items-center justify-between gap-3 rounded-xl bg-[#EDEDED] px-3.5 py-2.5">
                  <span className="shrink-0 text-xs text-stone-500">服务商</span>
                  <select
                    value={settings.presetId}
                    onChange={(e) => handlePresetChange(e.target.value as ProviderPresetId)}
                    className="max-w-[68%] bg-transparent text-right text-xs font-semibold text-[#234E3E] outline-none"
                  >
                    {PROVIDER_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#EDEDED] px-3.5 py-2.5">
                  <span className="shrink-0 text-xs text-stone-500">API Key</span>
                  <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
                    <input
                      type={showKey ? 'text' : 'password'}
                      value={settings.apiKey}
                      onChange={(e) => {
                        setTestResult(null);
                        setSettings({ ...settings, apiKey: e.target.value });
                      }}
                      placeholder="粘贴你的 Key"
                      className="w-full bg-transparent text-right text-xs text-stone-900 placeholder:text-stone-400 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((v) => !v)}
                      className="shrink-0 text-stone-400"
                      aria-label={showKey ? '隐藏 Key' : '显示 Key'}
                    >
                      {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <label className="flex items-center justify-between gap-3 rounded-xl bg-[#EDEDED] px-3.5 py-2.5">
                  <span className="shrink-0 text-xs text-stone-500">Base URL</span>
                  <input
                    type="url"
                    value={settings.baseUrl}
                    onChange={(e) => {
                      setTestResult(null);
                      setSettings({ ...settings, baseUrl: e.target.value });
                    }}
                    placeholder="https://.../v1"
                    className="w-full bg-transparent text-right text-xs text-stone-900 placeholder:text-stone-400 outline-none"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 rounded-xl bg-[#EDEDED] px-3.5 py-2.5">
                  <span className="shrink-0 text-xs text-stone-500">视觉模型</span>
                  <input
                    type="text"
                    value={settings.model}
                    onChange={(e) => {
                      setTestResult(null);
                      setSettings({ ...settings, model: e.target.value });
                    }}
                    placeholder="gemini-2.5-flash"
                    className="w-full bg-transparent text-right text-xs text-stone-900 placeholder:text-stone-400 outline-none"
                  />
                </label>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <p className="text-[11px] leading-relaxed text-stone-400">
                    {activePreset.hint}
                  </p>
                  <button
                    type="button"
                    disabled={testing}
                    onClick={() => void handleTestConnection()}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#EEF4F1] px-3 py-2 text-xs font-semibold text-[#234E3E] active:scale-95 disabled:opacity-50"
                  >
                    {testing ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>测试中</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>测试连接</span>
                      </>
                    )}
                  </button>
                </div>

                {testResult && (
                  <p
                    className={`flex items-center gap-1.5 text-xs font-medium ${
                      testResult.ok ? 'text-[#234E3E]' : 'text-[#C85A32]'
                    }`}
                  >
                    {testResult.ok && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
                    <span>{testResult.text}</span>
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  persistProfileAndAI(false);
                  setView('menu');
                }}
                className="w-full rounded-2xl bg-[#234E3E] py-3.5 text-sm font-semibold text-white active:scale-[0.99]"
              >
                保存接口配置
              </button>
            </div>
          )}

          {view === 'usage' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-[20px] bg-white p-3.5 text-center shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                  <p className="text-[11px] text-stone-400">今日</p>
                  <p className="mt-1 text-xl font-bold tabular-nums text-stone-900">
                    {usage.todayCount}
                    <span className="ml-0.5 text-[10px] font-normal text-stone-400">次</span>
                  </p>
                  <p className="mt-0.5 text-[11px] tabular-nums text-stone-500">
                    {formatTokenCount(todayTokens)} tok
                  </p>
                </div>
                <div className="rounded-[20px] bg-white p-3.5 text-center shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                  <p className="text-[11px] text-stone-400">本月</p>
                  <p className="mt-1 text-xl font-bold tabular-nums text-[#234E3E]">
                    {usage.monthCount}
                    <span className="ml-0.5 text-[10px] font-normal text-stone-400">次</span>
                  </p>
                  <p className="mt-0.5 text-[11px] tabular-nums text-[#234E3E]/80">
                    {formatTokenCount(monthTokens)} tok
                  </p>
                </div>
                <div className="rounded-[20px] bg-white p-3.5 text-center shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                  <p className="text-[11px] text-stone-400">累计</p>
                  <p className="mt-1 text-xl font-bold tabular-nums text-[#5B8291]">
                    {usage.totalCount}
                    <span className="ml-0.5 text-[10px] font-normal text-stone-400">次</span>
                  </p>
                  <p className="mt-0.5 text-[11px] tabular-nums text-[#5B8291]/80">
                    {formatTokenCount(totalTokens)} tok
                  </p>
                </div>
              </div>

              {/* Token Breakdown & Transparent Price Estimator */}
              <div className="space-y-3 rounded-[22px] border border-[#E5E5E5] bg-white p-4 shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-stone-500">当前模型</span>
                  <span className="truncate text-xs font-semibold text-stone-800">
                    {settings.model || '未填写'}
                  </span>
                </div>

                {/* Auto-recommended pricing banner */}
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F7F7F7] px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-stone-700">
                      参考价（{inferredPreset.label}）：输入 ¥{inferredPreset.inputCny} / 输出 ¥{inferredPreset.outputCny}
                    </p>
                    <p className="text-[10px] text-stone-400">
                      {inferredPreset.note}（每百万 Token）
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      saveAIPrices(inferredPreset.inputCny, inferredPreset.outputCny);
                      setUsage(loadAIUsage());
                    }}
                    className="shrink-0 rounded-lg bg-[#234E3E] px-2.5 py-1 text-[10px] font-semibold text-white active:scale-95"
                  >
                    一键套用
                  </button>
                </div>

                {/* Quick preset pills */}
                <div className="flex flex-wrap gap-1.5">
                  {MODEL_PRICE_PRESETS.map((preset) => {
                    const active =
                      Math.abs(inputPrice - preset.inputCny) < 0.05 &&
                      Math.abs(outputPrice - preset.outputCny) < 0.05;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          saveAIPrices(preset.inputCny, preset.outputCny);
                          setUsage(loadAIUsage());
                        }}
                        className={`rounded-full border px-2.5 py-1 text-[10px] font-medium transition active:scale-95 ${
                          active
                            ? 'border-[#234E3E]/40 bg-[#EEF4F1] font-semibold text-[#234E3E]'
                            : 'border-[#E5E5E5] bg-[#F7F7F7] text-stone-600'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                {/* Separate Input / Output Pricing */}
                <div className="grid grid-cols-2 gap-2">
                  <label className="rounded-xl bg-[#EDEDED] px-3 py-2">
                    <span className="block text-[10px] text-stone-500">输入单价 (元/百万)</span>
                    <div className="mt-0.5 flex items-baseline justify-between gap-1">
                      <span className="text-[10px] text-stone-400 tabular-nums">
                        {usage.monthPromptTokens.toLocaleString()} tok
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={inputPrice || ''}
                        onChange={(e) => {
                          const val = Math.max(0, Number(e.target.value) || 0);
                          saveAIPrices(val, outputPrice);
                          setUsage(loadAIUsage());
                        }}
                        placeholder="0"
                        className="w-16 bg-transparent text-right text-xs font-bold tabular-nums text-stone-900 outline-none"
                      />
                    </div>
                  </label>

                  <label className="rounded-xl bg-[#EDEDED] px-3 py-2">
                    <span className="block text-[10px] text-stone-500">输出单价 (元/百万)</span>
                    <div className="mt-0.5 flex items-baseline justify-between gap-1">
                      <span className="text-[10px] text-stone-400 tabular-nums">
                        {usage.monthCompletionTokens.toLocaleString()} tok
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={outputPrice || ''}
                        onChange={(e) => {
                          const val = Math.max(0, Number(e.target.value) || 0);
                          saveAIPrices(inputPrice, val);
                          setUsage(loadAIUsage());
                        }}
                        placeholder="0"
                        className="w-16 bg-transparent text-right text-xs font-bold tabular-nums text-stone-900 outline-none"
                      />
                    </div>
                  </label>
                </div>

                <div className="space-y-1 rounded-xl bg-[#EEF4F1] px-3.5 py-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#234E3E]">本月预估花费</span>
                    <span className="font-bold tabular-nums text-[#234E3E]">
                      ≈ ¥{monthCostCny.toFixed(3)}
                      <span className="ml-2 font-normal text-stone-500">
                        (累计 ¥{totalCostCny.toFixed(3)})
                      </span>
                    </span>
                  </div>
                  <p className="text-[10px] text-[#234E3E]/75 tabular-nums">
                    算法：输入 ¥{monthInCost.toFixed(3)} + 输出 ¥{monthOutCost.toFixed(3)}（分开按百万 Token 计费后相加）
                  </p>
                </div>
              </div>

              <p className="px-1 text-[11px] leading-relaxed text-stone-400">
                说明：AI 接口按「输入(发给AI的内容)」与「输出(AI回复的内容)」分别计费，通常输出单价更高。以上内置为常见公开参考价，实际账单以你使用的 API 服务商为准。
              </p>

              <button
                type="button"
                onClick={() => {
                  resetAIUsage();
                  setUsage(loadAIUsage());
                }}
                className="w-full rounded-2xl bg-white py-3 text-xs font-semibold text-[#C85A32] active:scale-[0.99]"
              >
                清零次数与 Token
              </button>
            </div>
          )}

          {view === 'backup' && (
            <div className="space-y-4">
              <div className="rounded-[24px] border border-[#E5E5E5] bg-white p-4 shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                <p className="text-xs font-medium text-stone-400">当前设备已存储</p>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-[#EDEDED] py-2.5">
                    <div className="text-lg font-bold tabular-nums text-stone-900">
                      {logCounts.food}
                    </div>
                    <div className="text-[11px] text-stone-400">饮食记录</div>
                  </div>
                  <div className="rounded-xl bg-[#EDEDED] py-2.5">
                    <div className="text-lg font-bold tabular-nums text-stone-900">
                      {logCounts.exercise}
                    </div>
                    <div className="text-[11px] text-stone-400">运动记录</div>
                  </div>
                  <div className="rounded-xl bg-[#EDEDED] py-2.5">
                    <div className="text-lg font-bold tabular-nums text-stone-900">
                      {logCounts.weight}
                    </div>
                    <div className="text-[11px] text-stone-400">体重记录</div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleExport}
                  className="flex items-center justify-center gap-1.5 rounded-2xl bg-white py-3.5 text-xs font-semibold text-[#234E3E] shadow-[0_2px_10px_rgba(0,0,0,0.025)] active:scale-95"
                >
                  <Download className="h-4 w-4" />
                  <span>导出 JSON 备份</span>
                </button>
                <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-white py-3.5 text-xs font-semibold text-[#234E3E] shadow-[0_2px_10px_rgba(0,0,0,0.025)] active:scale-95">
                  <Upload className="h-4 w-4" />
                  <span>导入 JSON 恢复</span>
                  <input
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImport}
                    className="hidden"
                  />
                </label>
              </div>

              {backupMsg && (
                <p
                  className={`px-1 text-xs ${
                    backupMsg.type === 'ok' ? 'text-[#234E3E]' : 'text-[#C85A32]'
                  }`}
                >
                  {backupMsg.text}
                </p>
              )}
            </div>
          )}

          {view === 'lock' && (
            <div className="space-y-4">
              <div className="space-y-3 rounded-[24px] border border-[#E5E5E5] bg-white p-4 shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                <p className="text-xs leading-relaxed text-stone-500">
                  可选功能（默认关闭）。开启后每次打开「拍卡」需输入 4 位数字密码，适合防止他人借用手机时看到体重与饮食记录。
                </p>

                <label className="flex items-center justify-between rounded-xl bg-[#EDEDED] px-3.5 py-3">
                  <span className="text-xs font-medium text-stone-700">4 位数字密码</span>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={pinDraft}
                    onChange={(e) => {
                      setLockMsg(null);
                      setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4));
                    }}
                    placeholder="输入4位数字"
                    className="w-28 bg-transparent text-right text-sm font-bold tracking-widest text-stone-900 outline-none"
                  />
                </label>

                {lockMsg && (
                  <p className="text-xs font-medium text-[#234E3E]">{lockMsg}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleSaveLock(false)}
                  className="rounded-2xl bg-white py-3.5 text-xs font-semibold text-stone-600 active:scale-95"
                >
                  关闭隐私锁
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveLock(true)}
                  className="rounded-2xl bg-[#234E3E] py-3.5 text-xs font-semibold text-white active:scale-95"
                >
                  开启 / 更新密码
                </button>
              </div>

              {/* Biometric / Face ID Card */}
              <div className="space-y-3 rounded-[24px] border border-[#E5E5E5] bg-white p-4 shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF4F1] text-[#234E3E]">
                      <ScanFace className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-stone-900">面容 / 生物识别解锁</p>
                      <p className="mt-0.5 text-[11px] text-stone-400">
                        {bioSupported === false
                          ? '当前浏览器暂不支持系统生物识别'
                          : lockConfig.biometricEnabled
                            ? '已绑定 · 锁屏时可一键刷脸解锁'
                            : '支持 iPhone Face ID / 指纹快捷解锁'}
                      </p>
                    </div>
                  </div>
                </div>

                <p className="text-[11px] leading-relaxed text-stone-500">
                  依托系统 WebAuthn 通行密钥，仅需点一下即可唤起 Apple 面容 ID 验证；如更换设备或识别失败，随时可用 4 位数字密码兜底。
                </p>

                {bioSupported !== false && (
                  <div className="flex gap-2">
                    {lockConfig.biometricEnabled ? (
                      <>
                        <button
                          type="button"
                          disabled={bioLoading}
                          onClick={() => void handleToggleBiometric(false)}
                          className="flex-1 rounded-xl bg-[#EDEDED] py-2.5 text-xs font-semibold text-stone-600 transition active:scale-95 disabled:opacity-50"
                        >
                          关闭面容
                        </button>
                        <button
                          type="button"
                          disabled={bioLoading}
                          onClick={() => void handleToggleBiometric(true)}
                          className="flex-1 rounded-xl bg-[#EEF4F1] py-2.5 text-xs font-semibold text-[#234E3E] transition active:scale-95 disabled:opacity-50"
                        >
                          {bioLoading ? '验证中...' : '重新绑定'}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={bioLoading}
                        onClick={() => void handleToggleBiometric(true)}
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#234E3E] py-2.5 text-xs font-semibold text-white transition active:scale-95 disabled:opacity-50"
                      >
                        {bioLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>{bioLoading ? '请在系统弹窗中验证...' : '绑定并开启面容解锁'}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {view === 'guide' && (
            <div className="space-y-3">
              <div className="rounded-[22px] border border-[#E5E5E5] bg-white p-4 space-y-1.5 shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                <h3 className="text-sm font-bold text-[#234E3E]">1. 配置 AI 识图引擎（获取 API Key）</h3>
                <p className="text-xs leading-relaxed text-stone-500">
                  进入「我的 → AI 识图引擎」选择服务商预设并粘贴 API Key：
                </p>
                <ul className="space-y-1 pl-3.5 text-xs leading-relaxed text-stone-500 list-disc">
                  <li>
                    <strong className="text-stone-700">国内直连推荐（硅基流动 SiliconFlow）</strong>：注册后在控制台创建 API Key，模型选择 <code className="rounded bg-[#EDEDED] px-1">Qwen/Qwen2.5-VL-72B-Instruct</code> 或视觉系列模型即可。
                  </li>
                  <li>
                    <strong className="text-stone-700">Gemini / OpenAI 兼容接口</strong>：支持在 Base URL 填写任意 OpenAI 兼容中转地址与模型名，填完可点「测试连接」验证。
                  </li>
                </ul>
              </div>

              <div className="rounded-[22px] border border-[#E5E5E5] bg-white p-4 space-y-1.5 shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                <h3 className="text-sm font-bold text-[#234E3E]">2. 拍餐食与包装袋如何更精准</h3>
                <ul className="space-y-1 pl-3.5 text-xs leading-relaxed text-stone-500 list-disc">
                  <li>
                    <strong className="text-stone-700">多图联合识别（正面 + 背面）</strong>：拍零食或预包装食品时，可先拍正面净含量，在确认页点「+ 补拍背面」或从相册一次多选（最多 3 张），AI 会结合净含量与成分表基准自动折算整包热量。
                  </li>
                  <li>
                    <strong className="text-stone-700">千焦（kJ）与份量折算</strong>：确认页与手写录入的热量旁均可一键切换 <code className="rounded bg-[#EDEDED] px-1">kcal / kJ</code>（按 1 kcal = 4.184 kJ 自动换算）；点「份量折算」可直接按包装基准（如 30g）折算成实际吃掉的克数（如 68g）。
                  </li>
                  <li>
                    <strong className="text-stone-700">日常菜品拍摄技巧</strong>：45° 斜拍看清菜品厚度并带入筷子/勺子作尺度参照，觉得油脂猜偏时可用下方烹饪标签（无油/水煮/重油外卖）点「重算」。
                  </li>
                </ul>
              </div>

              <div className="rounded-[22px] border border-[#E5E5E5] bg-white p-4 space-y-1.5 shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                <h3 className="text-sm font-bold text-[#234E3E]">3. 今日仪表盘、饮水与 AI 流式点评</h3>
                <p className="text-xs leading-relaxed text-stone-500">
                  支持 1 位小数精度展示（如 322.3 kcal），三大营养素超标后会如实显示大于 100% 的比例。点主卡片右上角 <strong className="text-stone-700">+250</strong> 可直接记一杯水；点卡片本体可进入微营养与饮水详情（追踪钠、钾、膳食纤维及按总热量 5% 推算的糖上限），并可按需触发 AI 流式点评下一餐。
                </p>
              </div>

              <div className="rounded-[22px] border border-[#E5E5E5] bg-white p-4 space-y-1.5 shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                <h3 className="text-sm font-bold text-[#234E3E]">4. 「饮食」模板、我的方案与 AI 定制</h3>
                <p className="text-xs leading-relaxed text-stone-500">
                  底栏「饮食」内置 16+8 轻断食、高蛋白增肌、碳循环模板；支持把「今日流水」一键存为「我的方案」或新建空白方案；所有方案支持调整参考总热量及碳/蛋/脂克数等比缩放，单餐内支持删减、拍照识餐、从「最近常吃」读取或手写加食材。AI 定制支持后台生成，等待期间可切去其他页面操作。
                </p>
              </div>

              <div className="rounded-[22px] border border-[#E5E5E5] bg-white p-4 space-y-1.5 shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                <h3 className="text-sm font-bold text-[#234E3E]">5. 手势操作与添加到桌面全屏</h3>
                <p className="text-xs leading-relaxed text-stone-500">
                  流水卡片支持<strong className="text-stone-700">左滑两段确认删除</strong>；「我的」二级子页与详情页支持<strong className="text-stone-700">从屏幕最左边缘向右滑动返回</strong>。iPhone/iPad 请用 Safari 点底部分享 →「添加到主屏幕」；Android 用 Chrome/Edge 菜单 →「安装应用」。
                </p>
              </div>

              <div className="rounded-[22px] border border-[#E5E5E5] bg-white p-4 space-y-1.5 shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                <h3 className="text-sm font-bold text-[#234E3E]">6. 数据备份与防丢失（必读）</h3>
                <p className="text-xs leading-relaxed text-stone-500">
                  拍卡没有任何后端服务器，所有记录与 API Key 均存储在当前设备浏览器本地。清理浏览器缓存、卸载浏览器或更换设备会导致数据清空，请定期到「我的 → 本地数据与备份」导出 JSON 文件妥善保存。
                </p>
              </div>

              <div className="rounded-[22px] bg-[#FDF3EC] p-4 space-y-1.5">
                <h3 className="text-sm font-bold text-[#C85A32]">免责声明</h3>
                <ul className="space-y-1 pl-3.5 text-xs leading-relaxed text-[#8C4324] list-disc">
                  <li>
                    <strong>非医疗与非专业营养诊断</strong>：本应用提供的热量、宏量/微营养素（含糖、钠、钾、纤维）参考、TDEE 推算及 AI 分析/饮食方案仅供日常健康自我管理参考，不构成医疗、临床营养诊断或治疗建议。孕期、哺乳期、糖尿病、肾病、进食障碍等特殊人群请务必遵从执业医师或注册营养师指导。
                  </li>
                  <li>
                    <strong>AI 估算误差说明</strong>：视觉识别与文本估算受拍摄光线、角度、容器遮挡及隐性烹调油盐影响，结果可能与真实数值存在偏差，重要记录请结合食品营养成分表手动核对。
                  </li>
                  <li>
                    <strong>本地存储与第三方接口责任</strong>：所有数据仅存于本地设备，开发者不承担因设备损坏或缓存清理造成的数据丢失责任；AI 请求由你的设备直连你自填的第三方服务商接口，相关调用费用与服务稳定性由对应接口方负责。
                  </li>
                </ul>
              </div>
            </div>
          )}

          {view === 'medals' && <MedalGalleryView summary={streakSummary} />}

          {view === 'about' && (
            <div className="space-y-3">
              <div className="rounded-[24px] border border-[#E5E5E5] bg-white p-5 space-y-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                <h3 className="text-base font-bold text-[#234E3E]">拍卡 CalSnap · v1.0.0</h3>
                <p className="text-xs leading-relaxed text-stone-500">
                  面向手机端优先的极简热量、营养、饮水与体重记录 PWA 工具。坚持零后端、无会员、无广告，所有数据仅保存在当前设备本地（localStorage + IndexedDB），AI 请求由浏览器直连你自填的 API。
                </p>
              </div>

              <div className="rounded-[24px] bg-[#FDF3EC] p-4 space-y-1.5">
                <h4 className="text-xs font-bold text-[#C85A32]">免责声明</h4>
                <p className="text-[11px] leading-relaxed text-[#8C4324]">
                  本应用所有热量与营养估算、TDEE 预算、饮食方案及 AI 点评内容仅供参考，不替代专业医疗或临床营养师建议；AI 识别存在一定误差，请结合实际包装标签核对；数据仅存储于本地，请定期导出备份。
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
  );

  if (isSubView) {
    return (
      <EdgeSwipeBack
        onBack={() => setView('menu')}
        className="fixed inset-0 z-50 flex flex-col bg-[#EDEDED] text-stone-900"
      >
        {headerAndContent}
      </EdgeSwipeBack>
    );
  }

  return (
    <div className="flex flex-1 flex-col text-stone-900">
      {headerAndContent}
    </div>
  );
}

function MenuRow({
  icon,
  title,
  summary,
  summaryHighlight = false,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  summary?: string;
  summaryHighlight?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-between px-4 py-3.5 text-left transition active:bg-[#EDEDED]"
    >
      <div className="flex items-center gap-3">
        {icon}
        <span className="text-sm font-medium text-stone-900">{title}</span>
      </div>
      <div className="flex items-center gap-1.5">
        {summary && (
          <span
            className={`text-xs ${
              summaryHighlight ? 'font-semibold text-[#D97745]' : 'text-stone-400'
            }`}
          >
            {summary}
          </span>
        )}
        <ChevronRight className="h-4 w-4 text-stone-300" />
      </div>
    </button>
  );
}
