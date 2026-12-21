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
  type ThemeMode,
} from '../lib/storage';
import { calculateGoalBudget } from '../lib/tdee';

interface SettingsModalProps {
  isOpen: boolean;
  initialSettings: AISettings;
  initialTargets: MacroTargets;
  initialWeightKg: number;
  streakSummary: StreakSummary;
  themeMode: ThemeMode;
  onChangeThemeMode: (mode: ThemeMode) => void;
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

function SectionHeading({ title }: { title: string }) {
  return (
    <div className="flex items-center gap-2.5 pt-1">
      <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 bg-stamp" />
      <h3 className="shrink-0 text-[20px] font-black leading-none tracking-tight text-ink">
        {title}
      </h3>
      <div aria-hidden="true" className="h-[2px] flex-1 bg-ink" />
    </div>
  );
}

export function SettingsModal({
  isOpen,
  initialSettings,
  initialTargets,
  initialWeightKg,
  streakSummary,
  themeMode,
  onChangeThemeMode,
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
  const [confirmResetUsageOpen, setConfirmResetUsageOpen] = useState(false);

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

  const isSubView = view !== 'menu';

  const headerAndContent = (
    <div className="mx-auto flex h-full w-full max-w-md flex-col bg-paper">
      {/* Header */}
      <header className="px-5 pt-[max(1rem,calc(0.5rem+env(safe-area-inset-top)))] pb-3">
        {!isSubView ? (
          <>
            <div className="flex items-center gap-1.5 text-xs font-extrabold tracking-[0.14em]">
              <span className="text-ink">拍卡</span>
              <span className="text-stamp">CAL-SNAP</span>
            </div>
            <h2 className="mt-2 text-[34px] font-black leading-none tracking-tight text-ink">
              我的<span className="text-stamp">。</span>
            </h2>
            <p className="mt-1.5 text-[13px] font-medium text-muted">
              连胜印章、身体目标与本地数据
            </p>
          </>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setView('menu')}
              className="inline-flex min-h-[36px] items-center gap-0.5 rounded-full border-[1.5px] border-ink bg-ticket py-1 pr-3 pl-2 text-xs font-bold text-ink transition duration-150 active:scale-[0.97]"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>返回</span>
            </button>
            <h2 className="truncate text-[18px] font-black tracking-tight text-ink">
              {VIEW_TITLES[view]}
            </h2>
            <span className="w-14 shrink-0" />
          </div>
        )}
      </header>

      <div
        className={`flex-1 space-y-5 overflow-y-auto px-5 py-2 ${
          isSubView ? 'pb-[max(2rem,env(safe-area-inset-bottom))]' : 'pb-28'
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
            <div className="space-y-3">
              <SectionHeading title="目标与引擎" />
              <div className="divide-y divide-line overflow-hidden rounded-meal border-[1.5px] border-line bg-ticket">
                <MenuRow
                  icon={<User className="h-4 w-4 text-ink" />}
                  title="身体档案与目标"
                  description="TDEE 离线推算与宏量配比"
                  value={`${weightKg}kg · ${targets.calories}`}
                  onClick={() => setView('profile')}
                />
                <MenuRow
                  icon={<Cpu className="h-4 w-4 text-stamp" />}
                  title="AI 识图引擎"
                  description={hasApiKey ? settings.model : '填 Key 后开启拍图识别'}
                  value={hasApiKey ? '已就绪' : '待配置'}
                  highlight={!hasApiKey}
                  onClick={() => setView('ai')}
                />
                <MenuRow
                  icon={<Activity className="h-4 w-4 text-fat" />}
                  title="AI 用量统计"
                  description="按输入/输出 Token 估算费用"
                  value={usageMenuSummary}
                  onClick={() => setView('usage')}
                />
              </div>
            </div>

            {/* Group 2: Data & Privacy */}
            <div className="space-y-3">
              <SectionHeading title="数据与隐私" />
              <div className="divide-y divide-line overflow-hidden rounded-meal border-[1.5px] border-line bg-ticket">
                <MenuRow
                  icon={<Database className="h-4 w-4 text-ink" />}
                  title="本地数据与备份"
                  description="纯本地存储，建议定期导出 JSON"
                  value={`共 ${totalRecords} 条`}
                  onClick={() => setView('backup')}
                />
                <MenuRow
                  icon={<Lock className="h-4 w-4 text-stamp" />}
                  title="隐私锁"
                  description="4 位数字密码或生物识别解锁"
                  value={lockConfig.enabled ? '已开启' : '未开启'}
                  onClick={() => {
                    setLockMsg(null);
                    setView('lock');
                  }}
                />
              </div>
            </div>

            {/* Group 3: Appearance */}
            <div className="space-y-3">
              <SectionHeading title="外观主题" />
              <div className="rounded-meal border-[1.5px] border-line bg-ticket p-2">
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'light', label: '日间食票' },
                      { id: 'dark', label: '夜练黑票' },
                      { id: 'system', label: '跟随系统' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeThemeMode(opt.id)}
                      className={`min-h-[42px] rounded-inner text-[13px] font-extrabold transition duration-150 active:scale-[0.97] ${
                        themeMode === opt.id
                          ? 'border-2 border-ink bg-ink text-white shadow-btn'
                          : 'border-[1.5px] border-transparent text-muted'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Group 4: Help & About */}
            <div className="space-y-3">
              <SectionHeading title="帮助与关于" />
              <div className="divide-y divide-line overflow-hidden rounded-meal border-[1.5px] border-line bg-ticket">
                <MenuRow
                  icon={<BookOpen className="h-4 w-4 text-ink" />}
                  title="使用指南与 API 教程"
                  description="配置方法、拍摄技巧与免责声明"
                  onClick={() => setView('guide')}
                />
                <MenuRow
                  icon={<ShieldCheck className="h-4 w-4 text-stamp" />}
                  title="关于拍卡"
                  description="零后端 · 隐私优先 PWA"
                  value="v1.2"
                  onClick={() => setView('about')}
                />
              </div>
            </div>
          </>
        )}

        {view === 'profile' && (
          <div className="space-y-4">
            {/* Offline TDEE & Goal Rate Calculator */}
            <div className="space-y-3 rounded-ticket border-2 border-ink bg-ticket p-4 shadow-ticket">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-stamp" />
                  <span className="text-[15px] font-black text-ink">科学预算推算（离线）</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTdee((v) => !v)}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-full border-[1.5px] border-line bg-paper px-3 py-1 text-xs font-bold text-ink transition duration-150 active:scale-[0.97]"
                >
                  <span>{showTdee ? '收起' : '调整档案'}</span>
                  {showTdee ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </button>
              </div>

              <div className="space-y-1.5 rounded-inner border-[1.5px] border-line bg-paper/60 p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="font-bold text-ink tabular-nums">
                    {weightKg}kg → {targetWeightKg}kg · {targetWeeks}周
                  </span>
                  <span className="tabular-nums text-muted">
                    TDEE {tdeeResult.tdee} · 每日 {tdeeResult.dailyDelta >= 0 ? `+${tdeeResult.dailyDelta}` : tdeeResult.dailyDelta} kcal
                  </span>
                </div>
                <p className="text-muted">
                  推荐预算：<strong className="font-extrabold text-ink tabular-nums">{tdeeResult.targets.calories} kcal</strong>
                  （碳 {tdeeResult.targets.carbs}g · 蛋 {tdeeResult.targets.protein}g · 脂 {tdeeResult.targets.fat}g）
                </p>
                {tdeeResult.safetyWarning && (
                  <p className="rounded-inner border-[1.5px] border-stamp/40 bg-ticket px-2.5 py-1.5 font-semibold text-stamp">
                    {tdeeResult.safetyWarning}
                  </p>
                )}
              </div>

              {showTdee && (
                <div className="space-y-3 border-t-[1.5px] border-line pt-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-muted">目标体重 (kg)</span>
                      <input
                        type="number"
                        step="0.1"
                        value={targetWeightInput}
                        onChange={(e) => setTargetWeightInput(e.target.value)}
                        className="w-full rounded-inner border-[1.5px] border-line bg-ticket px-3 py-2 text-[17px] font-black tabular-nums text-ink outline-none focus:border-ink"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-muted">期望周期 (周)</span>
                      <input
                        type="number"
                        min="1"
                        value={targetWeeksInput}
                        onChange={(e) => setTargetWeeksInput(e.target.value)}
                        className="w-full rounded-inner border-[1.5px] border-line bg-ticket px-3 py-2 text-[17px] font-black tabular-nums text-ink outline-none focus:border-ink"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-muted">性别</span>
                      <select
                        value={gender}
                        onChange={(e) => setGender(e.target.value as Gender)}
                        className="w-full rounded-inner border-[1.5px] border-line bg-ticket px-3 py-2.5 text-[14px] font-bold text-ink outline-none focus:border-ink"
                      >
                        <option value="male">男</option>
                        <option value="female">女</option>
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-muted">年龄</span>
                      <input
                        type="number"
                        value={ageInput}
                        onChange={(e) => setAgeInput(e.target.value)}
                        className="w-full rounded-inner border-[1.5px] border-line bg-ticket px-3 py-2 text-[17px] font-black tabular-nums text-ink outline-none focus:border-ink"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-muted">身高 (cm)</span>
                      <input
                        type="number"
                        value={heightInput}
                        onChange={(e) => setHeightInput(e.target.value)}
                        className="w-full rounded-inner border-[1.5px] border-line bg-ticket px-3 py-2 text-[17px] font-black tabular-nums text-ink outline-none focus:border-ink"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-muted">当前体重 (kg)</span>
                      <input
                        type="number"
                        step="0.1"
                        value={weightInput}
                        onChange={(e) => setWeightInput(e.target.value)}
                        className="w-full rounded-inner border-[1.5px] border-line bg-ticket px-3 py-2 text-[17px] font-black tabular-nums text-ink outline-none focus:border-ink"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-muted">日常活动水平</span>
                    <select
                      value={activity}
                      onChange={(e) => setActivity(e.target.value as ActivityLevel)}
                      className="w-full rounded-inner border-[1.5px] border-line bg-ticket px-3 py-2.5 text-[14px] font-bold text-ink outline-none focus:border-ink"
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
                    className="min-h-[44px] w-full rounded-full border-2 border-ink bg-ink py-2.5 text-[14px] font-extrabold text-white transition duration-150 active:scale-[0.97]"
                  >
                    应用推算预算 ({tdeeResult.targets.calories} kcal)
                  </button>
                </div>
              )}
            </div>

            <div className="rounded-meal border-[1.5px] border-line bg-ticket p-4">
              <div>
                <p className="text-xs font-medium text-muted">当前每日执行预算</p>
                <p className="mt-1 text-[34px] font-black leading-none tabular-nums text-ink">
                  {targets.calories}{' '}
                  <span className="text-sm font-bold text-muted">kcal</span>
                </p>
              </div>

              <div className="mt-3.5 space-y-2">
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-track">
                  <div className="bg-yolk" style={{ width: `${carbsPct}%` }} />
                  <div className="bg-protein" style={{ width: `${proteinPct}%` }} />
                  <div className="bg-fat" style={{ width: `${fatPct}%` }} />
                </div>
                <div className="flex justify-between text-xs font-bold tabular-nums text-muted">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-yolk" />
                    碳水 {carbsPct}%
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-protein" />
                    蛋白 {proteinPct}%
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-fat" />
                    脂肪 {fatPct}%
                  </span>
                </div>
              </div>

              <div className="mt-4 divide-y divide-line border-t-[1.5px] border-line">
                <label className="flex min-h-[52px] items-center justify-between py-2">
                  <span className="text-[14px] font-semibold text-ink">当前体重 (kg)</span>
                  <input
                    type="number"
                    step="0.1"
                    value={weightInput}
                    onChange={(e) => setWeightInput(e.target.value)}
                    className="w-24 rounded-inner border-[1.5px] border-line bg-paper/40 px-2.5 py-1.5 text-right text-[17px] font-black tabular-nums text-ink outline-none focus:border-ink"
                  />
                </label>
                <label className="flex min-h-[52px] items-center justify-between py-2">
                  <span className="text-[14px] font-semibold text-ink">每日热量 (kcal)</span>
                  <input
                    type="number"
                    value={targets.calories}
                    onChange={(e) => setTargets({ ...targets, calories: Number(e.target.value) })}
                    className="w-24 rounded-inner border-[1.5px] border-line bg-paper/40 px-2.5 py-1.5 text-right text-[17px] font-black tabular-nums text-ink outline-none focus:border-ink"
                  />
                </label>

                <div className="grid grid-cols-3 gap-2 pt-3">
                  <label className="rounded-inner border-[1.5px] border-line bg-ticket px-2.5 py-2">
                    <span className="block text-xs font-medium text-muted">碳水(g)</span>
                    <input
                      type="number"
                      value={targets.carbs}
                      onChange={(e) => setTargets({ ...targets, carbs: Number(e.target.value) })}
                      className="mt-0.5 w-full bg-transparent text-[17px] font-black tabular-nums text-ink outline-none"
                    />
                  </label>
                  <label className="rounded-inner border-[1.5px] border-line bg-ticket px-2.5 py-2">
                    <span className="block text-xs font-medium text-muted">蛋白(g)</span>
                    <input
                      type="number"
                      value={targets.protein}
                      onChange={(e) => setTargets({ ...targets, protein: Number(e.target.value) })}
                      className="mt-0.5 w-full bg-transparent text-[17px] font-black tabular-nums text-ink outline-none"
                    />
                  </label>
                  <label className="rounded-inner border-[1.5px] border-line bg-ticket px-2.5 py-2">
                    <span className="block text-xs font-medium text-muted">脂肪(g)</span>
                    <input
                      type="number"
                      value={targets.fat}
                      onChange={(e) => setTargets({ ...targets, fat: Number(e.target.value) })}
                      className="mt-0.5 w-full bg-transparent text-[17px] font-black tabular-nums text-ink outline-none"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-3">
                  <label className="rounded-inner border-[1.5px] border-line bg-ticket px-3 py-2">
                    <span className="block text-xs font-medium text-muted">钠上限 (mg)</span>
                    <input
                      type="number"
                      value={targets.sodiumMg ?? 2000}
                      onChange={(e) => setTargets({ ...targets, sodiumMg: Number(e.target.value) })}
                      className="mt-0.5 w-full bg-transparent text-[17px] font-black tabular-nums text-ink outline-none"
                    />
                  </label>
                  <label className="rounded-inner border-[1.5px] border-line bg-ticket px-3 py-2">
                    <span className="block text-xs font-medium text-muted">钾目标 (mg)</span>
                    <input
                      type="number"
                      value={targets.potassiumMg ?? 2000}
                      onChange={(e) =>
                        setTargets({ ...targets, potassiumMg: Number(e.target.value) })
                      }
                      className="mt-0.5 w-full bg-transparent text-[17px] font-black tabular-nums text-ink outline-none"
                    />
                  </label>
                  <label className="rounded-inner border-[1.5px] border-line bg-ticket px-3 py-2">
                    <span className="block text-xs font-medium text-muted">纤维 (g)</span>
                    <input
                      type="number"
                      value={targets.fiber ?? 25}
                      onChange={(e) => setTargets({ ...targets, fiber: Number(e.target.value) })}
                      className="mt-0.5 w-full bg-transparent text-[17px] font-black tabular-nums text-ink outline-none"
                    />
                  </label>
                  <label className="rounded-inner border-[1.5px] border-line bg-ticket px-3 py-2">
                    <span className="block text-xs font-medium text-muted">糖上限 (g)</span>
                    <input
                      type="number"
                      step="0.1"
                      value={targets.sugar ?? computeSugarTargetG(targets.calories)}
                      onChange={(e) => setTargets({ ...targets, sugar: Number(e.target.value) })}
                      className="mt-0.5 w-full bg-transparent text-[17px] font-black tabular-nums text-ink outline-none"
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
              className="min-h-[48px] w-full rounded-full border-2 border-ink bg-stamp py-3 text-[15px] font-extrabold text-white shadow-btn transition duration-150 active:scale-[0.97]"
            >
              保存档案与目标
            </button>
          </div>
        )}

        {view === 'ai' && (
          <div className="space-y-4">
            <div className="space-y-3 rounded-meal border-[1.5px] border-line bg-ticket p-4">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-muted">服务商</span>
                <select
                  value={settings.presetId}
                  onChange={(e) => handlePresetChange(e.target.value as ProviderPresetId)}
                  className="w-full rounded-inner border-[1.5px] border-line bg-ticket px-3.5 py-2.5 text-[14px] font-bold text-ink outline-none focus:border-ink"
                >
                  {PROVIDER_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="space-y-1">
                <span className="block text-xs font-medium text-muted">API Key</span>
                <div className="flex items-center gap-2 rounded-inner border-[1.5px] border-line bg-ticket px-3.5 py-2.5 focus-within:border-ink">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={settings.apiKey}
                    onChange={(e) => {
                      setTestResult(null);
                      setSettings({ ...settings, apiKey: e.target.value });
                    }}
                    placeholder="粘贴你的 Key"
                    className="min-w-0 flex-1 bg-transparent text-[14px] text-ink placeholder:text-muted outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    className="shrink-0 text-muted"
                    aria-label={showKey ? '隐藏 Key' : '显示 Key'}
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-muted">Base URL</span>
                <input
                  type="url"
                  value={settings.baseUrl}
                  onChange={(e) => {
                    setTestResult(null);
                    setSettings({ ...settings, baseUrl: e.target.value });
                  }}
                  placeholder="https://.../v1"
                  className="w-full rounded-inner border-[1.5px] border-line bg-ticket px-3.5 py-2.5 text-[14px] text-ink placeholder:text-muted outline-none focus:border-ink"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-muted">视觉模型</span>
                <input
                  type="text"
                  value={settings.model}
                  onChange={(e) => {
                    setTestResult(null);
                    setSettings({ ...settings, model: e.target.value });
                  }}
                  placeholder="gemini-2.5-flash"
                  className="w-full rounded-inner border-[1.5px] border-line bg-ticket px-3.5 py-2.5 text-[14px] text-ink placeholder:text-muted outline-none focus:border-ink"
                />
              </label>

              <div className="flex items-center justify-between gap-2 pt-1">
                <p className="text-xs leading-relaxed text-muted">{activePreset.hint}</p>
                <button
                  type="button"
                  disabled={testing}
                  onClick={() => void handleTestConnection()}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border-2 border-ink bg-ticket px-3.5 py-1.5 text-xs font-bold text-ink transition duration-150 active:scale-[0.97] disabled:opacity-50"
                >
                  {testing ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-stamp" />
                      <span>测试中</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5 text-stamp" />
                      <span>测试连接</span>
                    </>
                  )}
                </button>
              </div>

              {testResult && (
                <p
                  className={`flex items-center gap-1.5 text-xs font-bold ${
                    testResult.ok ? 'text-ink' : 'text-stamp'
                  }`}
                >
                  {testResult.ok && <CheckCircle2 className="h-4 w-4 shrink-0 text-stamp" />}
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
              className="min-h-[48px] w-full rounded-full border-2 border-ink bg-stamp py-3 text-[15px] font-extrabold text-white shadow-btn transition duration-150 active:scale-[0.97]"
            >
              保存接口配置
            </button>
          </div>
        )}

        {view === 'usage' && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-inner border-[1.5px] border-line bg-ticket p-3.5 text-center">
                <p className="text-xs font-medium text-muted">今日</p>
                <p className="mt-1 text-[22px] font-black leading-none tabular-nums text-ink">
                  {usage.todayCount}
                </p>
                <p className="mt-1 text-xs tabular-nums text-muted">
                  {formatTokenCount(todayTokens)} tok
                </p>
              </div>
              <div className="rounded-inner border-[1.5px] border-line bg-ticket p-3.5 text-center">
                <p className="text-xs font-medium text-muted">本月</p>
                <p className="mt-1 text-[22px] font-black leading-none tabular-nums text-stamp">
                  {usage.monthCount}
                </p>
                <p className="mt-1 text-xs tabular-nums text-muted">
                  {formatTokenCount(monthTokens)} tok
                </p>
              </div>
              <div className="rounded-inner border-[1.5px] border-line bg-ticket p-3.5 text-center">
                <p className="text-xs font-medium text-muted">累计</p>
                <p className="mt-1 text-[22px] font-black leading-none tabular-nums text-fat">
                  {usage.totalCount}
                </p>
                <p className="mt-1 text-xs tabular-nums text-muted">
                  {formatTokenCount(totalTokens)} tok
                </p>
              </div>
            </div>

            <div className="space-y-3 rounded-meal border-[1.5px] border-line bg-ticket p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted">当前模型</span>
                <span className="truncate text-[14px] font-bold text-ink">
                  {settings.model || '未填写'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-inner border-[1.5px] border-line bg-paper/60 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-ink">
                    参考价（{inferredPreset.label}）：¥{inferredPreset.inputCny} / ¥{inferredPreset.outputCny}
                  </p>
                  <p className="text-xs text-muted">{inferredPreset.note}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    saveAIPrices(inferredPreset.inputCny, inferredPreset.outputCny);
                    setUsage(loadAIUsage());
                  }}
                  className="min-h-[34px] shrink-0 rounded-full border-2 border-ink bg-ink px-3 py-1 text-xs font-bold text-white transition duration-150 active:scale-[0.97]"
                >
                  套用
                </button>
              </div>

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
                      className={`rounded-full px-3 py-1 text-xs font-bold transition duration-150 active:scale-[0.97] ${
                        active
                          ? 'border-[1.5px] border-ink bg-ink text-white'
                          : 'border-[1.5px] border-line bg-ticket text-ink'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="rounded-inner border-[1.5px] border-line bg-ticket px-3 py-2">
                  <span className="block text-xs text-muted">输入 (元/百万)</span>
                  <div className="mt-1 flex items-baseline justify-between gap-1">
                    <span className="text-xs tabular-nums text-muted">
                      {usage.monthPromptTokens.toLocaleString()}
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
                      className="w-16 bg-transparent text-right text-[17px] font-black tabular-nums text-ink outline-none"
                    />
                  </div>
                </label>

                <label className="rounded-inner border-[1.5px] border-line bg-ticket px-3 py-2">
                  <span className="block text-xs text-muted">输出 (元/百万)</span>
                  <div className="mt-1 flex items-baseline justify-between gap-1">
                    <span className="text-xs tabular-nums text-muted">
                      {usage.monthCompletionTokens.toLocaleString()}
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
                      className="w-16 bg-transparent text-right text-[17px] font-black tabular-nums text-ink outline-none"
                    />
                  </div>
                </label>
              </div>

              <div className="space-y-1 rounded-inner border-[1.5px] border-line bg-paper/60 px-3.5 py-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-ink">本月预估花费</span>
                  <span className="font-black tabular-nums text-stamp">
                    ≈ ¥{monthCostCny.toFixed(3)}
                    <span className="ml-2 font-medium text-muted">
                      (累计 ¥{totalCostCny.toFixed(3)})
                    </span>
                  </span>
                </div>
                <p className="tabular-nums text-muted">
                  输入 ¥{monthInCost.toFixed(3)} + 输出 ¥{monthOutCost.toFixed(3)}
                </p>
              </div>
            </div>

            <p className="px-1 text-xs leading-relaxed text-muted">
              说明：AI 接口按输入与输出分别计费，以上内置为公开参考价，实际账单以服务商为准。
            </p>

            {/* Destructive action: white bg + stamp red text & border */}
            <button
              type="button"
              onClick={() => setConfirmResetUsageOpen(true)}
              className="min-h-[46px] w-full rounded-full border-2 border-stamp bg-ticket py-2.5 text-[14px] font-extrabold text-stamp transition duration-150 active:scale-[0.97]"
            >
              清零次数与 Token
            </button>
          </div>
        )}

        {view === 'backup' && (
          <div className="space-y-4">
            <div className="rounded-meal border-[1.5px] border-line bg-ticket p-4">
              <p className="text-xs font-medium text-muted">当前设备已存储</p>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-inner border-[1.5px] border-line bg-paper/50 py-3">
                  <div className="text-[22px] font-black leading-none tabular-nums text-ink">
                    {logCounts.food}
                  </div>
                  <div className="mt-1 text-xs text-muted">饮食记录</div>
                </div>
                <div className="rounded-inner border-[1.5px] border-line bg-paper/50 py-3">
                  <div className="text-[22px] font-black leading-none tabular-nums text-ink">
                    {logCounts.exercise}
                  </div>
                  <div className="mt-1 text-xs text-muted">运动记录</div>
                </div>
                <div className="rounded-inner border-[1.5px] border-line bg-paper/50 py-3">
                  <div className="text-[22px] font-black leading-none tabular-nums text-ink">
                    {logCounts.weight}
                  </div>
                  <div className="mt-1 text-xs text-muted">体重记录</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleExport}
                className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-stamp py-3 text-[14px] font-extrabold text-white shadow-btn transition duration-150 active:scale-[0.97]"
              >
                <Download className="h-4 w-4" />
                <span>导出备份</span>
              </button>
              <label className="flex min-h-[48px] cursor-pointer items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-ticket py-3 text-[14px] font-bold text-ink transition duration-150 active:scale-[0.97]">
                <Upload className="h-4 w-4" />
                <span>导入恢复</span>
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
                className={`px-1 text-xs font-bold ${
                  backupMsg.type === 'ok' ? 'text-ink' : 'text-stamp'
                }`}
              >
                {backupMsg.text}
              </p>
            )}
          </div>
        )}

        {view === 'lock' && (
          <div className="space-y-4">
            <div className="space-y-3 rounded-meal border-[1.5px] border-line bg-ticket p-4">
              <p className="text-xs leading-relaxed text-muted">
                可选功能（默认关闭）。开启后每次打开「拍卡」需输入 4 位数字密码。
              </p>

              <label className="flex min-h-[52px] items-center justify-between rounded-inner border-[1.5px] border-line bg-ticket px-3.5 py-2 focus-within:border-ink">
                <span className="text-[14px] font-semibold text-ink">4 位数字密码</span>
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
                  className="w-28 bg-transparent text-right text-[17px] font-black tracking-widest text-ink placeholder:text-muted placeholder:font-normal placeholder:tracking-normal outline-none"
                />
              </label>

              {lockMsg && <p className="text-xs font-bold text-stamp">{lockMsg}</p>}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleSaveLock(false)}
                className="min-h-[48px] rounded-full border-2 border-ink bg-ticket py-3 text-[14px] font-bold text-ink transition duration-150 active:scale-[0.97]"
              >
                关闭隐私锁
              </button>
              <button
                type="button"
                onClick={() => handleSaveLock(true)}
                className="min-h-[48px] rounded-full border-2 border-ink bg-stamp py-3 text-[14px] font-extrabold text-white shadow-btn transition duration-150 active:scale-[0.97]"
              >
                开启 / 更新
              </button>
            </div>

            <div className="space-y-3 rounded-meal border-[1.5px] border-line bg-ticket p-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-inner border-[1.5px] border-line bg-paper text-ink">
                  <ScanFace className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[14px] font-extrabold text-ink">面容 / 生物识别解锁</p>
                  <p className="mt-0.5 text-xs text-muted">
                    {bioSupported === false
                      ? '当前浏览器暂不支持系统生物识别'
                      : lockConfig.biometricEnabled
                        ? '已绑定 · 锁屏时可一键刷脸解锁'
                        : '支持 iPhone Face ID / 指纹快捷解锁'}
                  </p>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-muted">
                依托系统 WebAuthn 通行密钥唤起验证；如识别失败，随时可用 4 位数字密码兜底。
              </p>

              {bioSupported !== false && (
                <div className="flex gap-2">
                  {lockConfig.biometricEnabled ? (
                    <>
                      <button
                        type="button"
                        disabled={bioLoading}
                        onClick={() => void handleToggleBiometric(false)}
                        className="min-h-[44px] flex-1 rounded-full border-2 border-ink bg-ticket py-2.5 text-xs font-bold text-ink transition duration-150 active:scale-[0.97] disabled:opacity-50"
                      >
                        关闭面容
                      </button>
                      <button
                        type="button"
                        disabled={bioLoading}
                        onClick={() => void handleToggleBiometric(true)}
                        className="min-h-[44px] flex-1 rounded-full border-2 border-ink bg-ink py-2.5 text-xs font-bold text-white transition duration-150 active:scale-[0.97] disabled:opacity-50"
                      >
                        {bioLoading ? '验证中...' : '重新绑定'}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={bioLoading}
                      onClick={() => void handleToggleBiometric(true)}
                      className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-ink py-2.5 text-xs font-bold text-white transition duration-150 active:scale-[0.97] disabled:opacity-50"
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
            <GuideCard title="1. 配置 AI 识图引擎（获取 API Key）">
              <p>进入「我的 → AI 识图引擎」选择服务商预设并粘贴 API Key：</p>
              <ul className="list-disc space-y-1 pl-4">
                <li>
                  <strong className="text-ink">国内直连推荐（硅基流动 SiliconFlow）</strong>：注册后创建 API Key，模型选择{' '}
                  <code className="rounded border border-line bg-paper px-1 text-ink">
                    Qwen/Qwen2.5-VL-72B-Instruct
                  </code>
                  。
                </li>
                <li>
                  <strong className="text-ink">Gemini / OpenAI 兼容接口</strong>：支持在 Base URL 填写任意 OpenAI 兼容中转地址与模型名，填完可点「测试连接」验证。
                </li>
              </ul>
            </GuideCard>

            <GuideCard title="2. 拍餐食与包装袋如何更精准">
              <ul className="list-disc space-y-1 pl-4">
                <li>
                  <strong className="text-ink">多图联合识别（正面 + 背面）</strong>：拍包装食品可先拍正面净含量，在确认页点「+ 补拍背面」（最多 3 张），AI 自动折算整包热量。
                </li>
                <li>
                  <strong className="text-ink">千焦（kJ）与份量折算</strong>：确认页热量旁可切换 <code className="rounded border border-line bg-paper px-1 text-ink">kcal / kJ</code>；点「份量折算」可按包装基准折算实际克数。
                </li>
                <li>
                  <strong className="text-ink">日常拍摄技巧</strong>：45° 斜拍并带入筷子/勺子作尺度参照，觉得油脂猜偏时可用下方烹饪标签点「重算」。
                </li>
              </ul>
            </GuideCard>

            <GuideCard title="3. 今日食票、饮食方案与 AI 助手">
              <p>
                支持 1 位小数精度展示。点主票面进入微营养与饮水详情；底栏「饮食」内置模板库、我的方案与 AI 定制；底栏「问 AI」支持携带今日上下文与深度思考模式。
              </p>
            </GuideCard>

            <GuideCard title="4. 手势操作与数据备份">
              <p>
                流水卡片支持左滑两段确认删除；二级子页支持从最左边缘向右滑返回。所有记录仅存在本地浏览器，请定期在「我的 → 本地数据与备份」导出 JSON。
              </p>
            </GuideCard>

            <div className="space-y-1.5 rounded-meal border-[1.5px] border-stamp bg-ticket p-4">
              <h3 className="text-[14px] font-black text-stamp">免责声明</h3>
              <p className="text-xs leading-relaxed text-muted">
                本应用提供的热量、营养素参考、TDEE 推算及 AI 建议仅供参考，不构成医疗或临床营养诊断。AI 估算受光线、角度与隐性油盐影响可能存在偏差，重要记录请结合包装标签核对。
              </p>
            </div>
          </div>
        )}

        {view === 'medals' && <MedalGalleryView summary={streakSummary} />}

        {view === 'about' && (
          <div className="space-y-3">
            <div className="space-y-2 rounded-ticket border-2 border-ink bg-ticket p-5 shadow-ticket">
              <span className="inline-block rotate-[4deg] rounded-stamp border-2 border-stamp bg-ticket px-2 py-0.5 text-xs font-extrabold text-stamp">
                v1.2
              </span>
              <h3 className="text-[20px] font-black text-ink">拍卡 CalSnap</h3>
              <p className="text-[14px] leading-relaxed text-muted">
                面向手机端优先的极简热量、营养、饮水与体重记录 PWA 工具。坚持零后端、无会员、无广告，所有数据仅保存在当前设备本地（localStorage + IndexedDB），AI 请求由浏览器直连你自填的 API。
              </p>
            </div>

            <div className="space-y-1.5 rounded-meal border-[1.5px] border-stamp bg-ticket p-4">
              <h4 className="text-xs font-black text-stamp">免责声明</h4>
              <p className="text-xs leading-relaxed text-muted">
                所有热量与营养估算、TDEE 预算、饮食方案及 AI 点评内容仅供参考，不替代专业医疗或临床营养师建议；数据仅存储于本地，请定期导出备份。
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Confirmation Mini-Ticket for Destructive Reset */}
      {confirmResetUsageOpen && (
        <div
          onClick={() => setConfirmResetUsageOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs space-y-3 rounded-ticket border-2 border-ink bg-ticket p-5 text-center shadow-ticket"
          >
            <span className="inline-block rotate-[4deg] rounded-stamp border-2 border-stamp px-2.5 py-0.5 text-xs font-extrabold text-stamp">
              确认操作
            </span>
            <h3 className="text-[18px] font-black text-ink">清零用量统计？</h3>
            <p className="text-xs leading-relaxed text-muted">
              将清零今日、本月与累计的调用次数及 Token 计数，此操作不可撤销。
            </p>
            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmResetUsageOpen(false)}
                className="min-h-[44px] flex-1 rounded-full border-2 border-ink bg-ticket text-[14px] font-bold text-ink transition duration-150 active:scale-[0.97]"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  resetAIUsage();
                  setUsage(loadAIUsage());
                  setConfirmResetUsageOpen(false);
                }}
                className="min-h-[44px] flex-1 rounded-full border-2 border-ink bg-stamp text-[14px] font-extrabold text-white shadow-btn transition duration-150 active:scale-[0.97]"
              >
                确认清零
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (isSubView) {
    return (
      <EdgeSwipeBack
        onBack={() => setView('menu')}
        className="fixed inset-0 z-50 flex flex-col bg-paper text-ink"
      >
        {headerAndContent}
      </EdgeSwipeBack>
    );
  }

  return <div className="flex flex-1 flex-col bg-paper text-ink">{headerAndContent}</div>;
}

function GuideCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5 rounded-meal border-[1.5px] border-line bg-ticket p-4">
      <h3 className="text-[14px] font-black text-ink">{title}</h3>
      <div className="space-y-1.5 text-xs leading-relaxed text-muted">{children}</div>
    </div>
  );
}

function MenuRow({
  icon,
  title,
  description,
  value,
  highlight = false,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  value?: string;
  highlight?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[58px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition duration-150 active:bg-paper/70"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-inner bg-paper">
          {icon}
        </span>
        <div className="min-w-0">
          <p className="truncate text-[15px] font-bold text-ink">{title}</p>
          {description && (
            <p className="mt-0.5 truncate text-xs text-muted">{description}</p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {value && (
          <span
            className={`text-[14px] font-semibold tabular-nums ${
              highlight ? 'font-extrabold text-stamp' : 'text-muted'
            }`}
          >
            {value}
          </span>
        )}
        <ChevronRight className="h-4 w-4 text-muted" />
      </div>
    </button>
  );
}
