import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Flame, Scale, X } from 'lucide-react';
import { getLogsInDateRange } from '../lib/db';
import { getTodayDateString } from '../lib/storage';
import type { ExerciseEntry, FoodEntry, MacroTargets, WeightEntry } from '../types';

interface ReportModalProps {
  isOpen: boolean;
  targets: MacroTargets;
  onClose: () => void;
  onSelectDate: (date: string) => void;
}

interface DaySummary {
  ymd: string;
  intake: number;
  burn: number;
  net: number;
  hasLog: boolean;
  onTarget: boolean;
}

interface PersonaResult {
  title: string;
  quote: string;
  tags: string[];
  stampLabel: string;
}

function formatYmd(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseYmd(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function getMondayOfWeek(ymd: string): Date {
  const dt = parseYmd(ymd);
  const day = dt.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diff);
  return dt;
}

const WEEKDAYS_MON = ['一', '二', '三', '四', '五', '六', '日'];
const KCAL_PER_RICE_BOWL = 174;

function getReportPersona(params: {
  loggedDays: number;
  onTargetDays: number;
  totalBurn: number;
  avgProtein: number;
  proteinTarget: number;
  weightDelta: number | null;
}): PersonaResult {
  const { loggedDays, onTargetDays, totalBurn, avgProtein, proteinTarget, weightDelta } = params;

  if (loggedDays === 0) {
    return {
      title: '蓄力待发中',
      quote: '拍下第一餐或记一次体重，解锁你的专属复盘称号。',
      tags: ['准备就绪', '轻盈启程', '3秒拍卡'],
      stampLabel: 'READY',
    };
  }

  if (totalBurn >= 1200) {
    return {
      title: '汗水永动机',
      quote: '你不是在消耗热量，是在用汗水雕刻另一个自己。',
      tags: ['燃脂达人', '活力满满', weightDelta && weightDelta < 0 ? '稳步减重' : '坚持运动'],
      stampLabel: 'ACTIVE',
    };
  }

  if (proteinTarget > 0 && avgProtein >= proteinTarget * 0.85 && loggedDays >= 3) {
    return {
      title: '高蛋白信徒',
      quote: '每一克蛋白质，都在为更紧致的线条投赞成票。',
      tags: ['蛋白充足', `打卡${loggedDays}天`, '干净饮食'],
      stampLabel: 'PRO',
    };
  }

  if (onTargetDays >= Math.max(2, Math.ceil(loggedDays * 0.7))) {
    return {
      title: '热量精算师',
      quote: '吃得明白、练得踏实，稳稳把节奏握在手里。',
      tags: [`达标${onTargetDays}天`, '自律在线', '节奏大师'],
      stampLabel: 'SOLID',
    };
  }

  return {
    title: '轻盈打卡人',
    quote: '记录本身就是改变的开始，不焦虑、慢慢来。',
    tags: [`记录${loggedDays}天`, '保持觉察', '持续进步'],
    stampLabel: 'KEEP',
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.closePath();
}

function WeightTrendChart({ logs }: { logs: WeightEntry[] }) {
  if (logs.length === 0) {
    return (
      <div className="py-5 text-center text-xs text-stone-400">
        本周期暂未记录体重 · 可在「手动 → 体重」中随手记一笔
      </div>
    );
  }

  if (logs.length === 1) {
    return (
      <div className="flex items-center justify-between py-3">
        <span className="text-xs text-stone-500">{logs[0].date.slice(5)}</span>
        <span className="text-lg font-bold tabular-nums text-[#5B8291]">
          {logs[0].weightKg.toFixed(1)} kg
        </span>
        <span className="text-[11px] text-stone-400">再记 1 天即可生成趋势线</span>
      </div>
    );
  }

  const displayLogs = logs.slice(-10);
  const weights = displayLogs.map((l) => l.weightKg);
  const minW = Math.min(...weights);
  const maxW = Math.max(...weights);
  const span = Math.max(0.5, maxW - minW);

  const width = 320;
  const height = 104;
  const padX = 22;
  const padTop = 24;
  const padBottom = 22;
  const plotH = height - padTop - padBottom;
  const plotW = width - padX * 2;

  const points = displayLogs.map((item, idx) => {
    const x = padX + (idx / Math.max(1, displayLogs.length - 1)) * plotW;
    const y = padTop + ((maxW - item.weightKg) / span) * plotH;
    return { x, y, ...item };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <svg className="mt-2 w-full overflow-visible" viewBox={`0 0 ${width} ${height}`}>
      {/* Subtle dashed baseline */}
      <line
        x1={padX}
        y1={padTop + plotH / 2}
        x2={width - padX}
        y2={padTop + plotH / 2}
        stroke="#ECE9E0"
        strokeDasharray="3 3"
      />
      <polyline
        fill="none"
        stroke="#5B8291"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={polyline}
      />
      {points.map((p) => (
        <g key={p.date}>
          <circle cx={p.x} cy={p.y} r="4" fill="#FFFFFF" stroke="#5B8291" strokeWidth="2.2" />
          <text
            x={p.x}
            y={p.y - 9}
            textAnchor="middle"
            className="fill-stone-700 text-[9px] font-semibold tabular-nums"
          >
            {p.weightKg.toFixed(1)}
          </text>
          <text
            x={p.x}
            y={height - 4}
            textAnchor="middle"
            className="fill-stone-400 text-[8.5px] tabular-nums"
          >
            {p.date.slice(5).replace('-', '/')}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function ReportModal({
  isOpen,
  targets,
  onClose,
  onSelectDate,
}: ReportModalProps) {
  const todayStr = getTodayDateString();
  const [tab, setTab] = useState<'week' | 'month'>('week');
  const [monthOffset, setMonthOffset] = useState(0);
  const [weekOffset, setWeekOffset] = useState(0);

  const [foodLogs, setFoodLogs] = useState<FoodEntry[]>([]);
  const [exerciseLogs, setExerciseLogs] = useState<ExerciseEntry[]>([]);
  const [weightLogs, setWeightLogs] = useState<WeightEntry[]>([]);
  const [exporting, setExporting] = useState(false);

  const period = useMemo(() => {
    if (tab === 'month') {
      const base = parseYmd(todayStr);
      const target = new Date(base.getFullYear(), base.getMonth() + monthOffset, 1);
      const year = target.getFullYear();
      const month = target.getMonth() + 1;
      const daysInMonth = new Date(year, month, 0).getDate();
      const start = formatYmd(new Date(year, month - 1, 1));
      const end = formatYmd(new Date(year, month - 1, daysInMonth));
      const firstWeekdayMon = (new Date(year, month - 1, 1).getDay() + 6) % 7;
      return {
        label: `${year}年${month}月`,
        start,
        end,
        daysInMonth,
        firstWeekdayMon,
      };
    }

    const mon = getMondayOfWeek(todayStr);
    mon.setDate(mon.getDate() + weekOffset * 7);
    const sun = new Date(mon);
    sun.setDate(mon.getDate() + 6);
    const start = formatYmd(mon);
    const end = formatYmd(sun);
    const label = `${mon.getMonth() + 1}/${mon.getDate()} - ${sun.getMonth() + 1}/${sun.getDate()}`;
    return {
      label,
      start,
      end,
      daysInMonth: 7,
      firstWeekdayMon: 0,
    };
  }, [tab, monthOffset, weekOffset, todayStr]);

  useEffect(() => {
    if (!isOpen) return;
    void getLogsInDateRange(period.start, period.end).then(
      ({ foodLogs: f, exerciseLogs: e, weightLogs: w }) => {
        setFoodLogs(f);
        setExerciseLogs(e);
        setWeightLogs(w);
      },
    );
  }, [isOpen, period.start, period.end]);

  const { dayMap, stats, daysList, persona } = useMemo(() => {
    const map = new Map<string, DaySummary>();
    const list: DaySummary[] = [];

    const startDt = parseYmd(period.start);
    for (let i = 0; i < period.daysInMonth; i += 1) {
      const dt = new Date(startDt);
      dt.setDate(startDt.getDate() + i);
      const ymd = formatYmd(dt);
      const entry: DaySummary = {
        ymd,
        intake: 0,
        burn: 0,
        net: 0,
        hasLog: false,
        onTarget: false,
      };
      map.set(ymd, entry);
      list.push(entry);
    }

    let totalProtein = 0;
    for (const f of foodLogs) {
      const item = map.get(f.date);
      if (item) {
        item.intake += f.calories;
        item.hasLog = true;
      }
      totalProtein += f.protein;
    }
    for (const e of exerciseLogs) {
      const item = map.get(e.date);
      if (item) {
        item.burn += e.calories;
        item.hasLog = true;
      }
    }

    let loggedDays = 0;
    let onTargetDays = 0;
    let totalNet = 0;
    let totalBurn = 0;

    for (const item of list) {
      item.net = item.intake - item.burn;
      item.onTarget = item.hasLog && item.net <= targets.calories;
      if (item.hasLog) {
        loggedDays += 1;
        totalNet += item.net;
        if (item.onTarget) onTargetDays += 1;
      }
      totalBurn += item.burn;
    }

    const avgNet = loggedDays > 0 ? Math.round(totalNet / loggedDays) : 0;
    const avgProtein = loggedDays > 0 ? Math.round(totalProtein / loggedDays) : 0;
    const riceBowls = Math.round(totalBurn / KCAL_PER_RICE_BOWL);

    const weightDelta =
      weightLogs.length >= 2
        ? Number((weightLogs[weightLogs.length - 1].weightKg - weightLogs[0].weightKg).toFixed(1))
        : null;
    const weightRiceBowls =
      weightDelta !== null ? Math.round((Math.abs(weightDelta) * 7700) / KCAL_PER_RICE_BOWL) : 0;

    const computedPersona = getReportPersona({
      loggedDays,
      onTargetDays,
      totalBurn,
      avgProtein,
      proteinTarget: targets.protein,
      weightDelta,
    });

    return {
      dayMap: map,
      daysList: list,
      persona: computedPersona,
      stats: {
        loggedDays,
        onTargetDays,
        avgNet,
        totalBurn: Math.round(totalBurn),
        riceBowls,
        weightDelta,
        weightRiceBowls,
      },
    };
  }, [period.start, period.daysInMonth, foodLogs, exerciseLogs, weightLogs, targets.calories, targets.protein]);

  if (!isOpen) return null;

  const canGoNext = tab === 'month' ? monthOffset < 0 : weekOffset < 0;

  const handleSaveCardImage = async () => {
    setExporting(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 750;
      canvas.height = 1040;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#F7F5F0';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const grad = ctx.createRadialGradient(375, 0, 20, 375, 0, 480);
      grad.addColorStop(0, 'rgba(217,119,69,0.12)');
      grad.addColorStop(1, 'rgba(247,245,240,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 750, 500);

      // Ticket Card Header
      ctx.fillStyle = '#234E3E';
      drawRoundedRect(ctx, 44, 48, 662, 62, 20);
      ctx.fill();
      ctx.fillStyle = '#F7F5F0';
      ctx.font = '600 22px system-ui, -apple-system, sans-serif';
      ctx.fillText(`拍卡 · ${tab === 'month' ? '健康月报' : '健康周报'}  ${period.label}`, 72, 87);

      // Persona White Ticket Body
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, 44, 126, 662, 220, 28);
      ctx.fill();

      ctx.fillStyle = '#234E3E';
      ctx.font = '700 44px system-ui, -apple-system, sans-serif';
      ctx.fillText(persona.title, 76, 194);

      ctx.fillStyle = '#57534E';
      ctx.font = '500 21px system-ui, -apple-system, sans-serif';
      ctx.fillText(persona.quote.slice(0, 26), 76, 238);
      if (persona.quote.length > 26) {
        ctx.fillText(persona.quote.slice(26), 76, 268);
      }

      // Tags
      let tagX = 76;
      persona.tags.forEach((tag) => {
        ctx.fillStyle = '#1C1917';
        const w = tag.length * 20 + 28;
        drawRoundedRect(ctx, tagX, 290, w, 36, 12);
        ctx.fill();
        ctx.fillStyle = '#F7F5F0';
        ctx.font = '600 17px system-ui, -apple-system, sans-serif';
        ctx.fillText(tag, tagX + 14, 314);
        tagX += w + 12;
      });

      // Summary card
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, 44, 368, 662, 280, 28);
      ctx.fill();

      const metricItems = [
        { label: '打卡 / 达标', val: `${stats.loggedDays}天 · ${stats.onTargetDays}达标`, color: '#234E3E' },
        { label: '日均净摄入', val: `${stats.avgNet} kcal`, color: '#5B8291' },
        { label: '累计运动消耗', val: `${stats.totalBurn} kcal`, color: '#D97745' },
        {
          label: '体重变化',
          val:
            stats.weightDelta !== null
              ? `${stats.weightDelta > 0 ? '+' : ''}${stats.weightDelta} kg`
              : '暂未记录',
          color: '#1C1917',
        },
      ];

      metricItems.forEach((m, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = 80 + col * 320;
        const y = 424 + row * 116;
        ctx.fillStyle = '#78716C';
        ctx.font = '500 20px system-ui, -apple-system, sans-serif';
        ctx.fillText(m.label, x, y);

        ctx.fillStyle = m.color;
        ctx.font = '700 34px system-ui, -apple-system, sans-serif';
        ctx.fillText(m.val, x, y + 46);
      });

      // Rice bowl pill
      ctx.fillStyle = '#FDF3EC';
      drawRoundedRect(ctx, 44, 668, 662, 72, 22);
      ctx.fill();
      ctx.fillStyle = '#234E3E';
      ctx.font = '600 23px system-ui, -apple-system, sans-serif';
      ctx.fillText(
        `累计运动消耗 ≈ ${stats.riceBowls} 碗米饭（150g/碗）`,
        80,
        712,
      );

      // Footprint card
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, 44, 760, 662, 220, 28);
      ctx.fill();
      ctx.fillStyle = '#78716C';
      ctx.font = '600 19px system-ui, -apple-system, sans-serif';
      ctx.fillText('每日足迹（深松针绿达标 · 焦糖橙略超）', 80, 804);

      if (tab === 'month') {
        daysList.forEach((d, idx) => {
          const pos = period.firstWeekdayMon + idx;
          const col = pos % 7;
          const row = Math.floor(pos / 7);
          const cx = 94 + col * 78;
          const cy = 836 + row * 32;
          ctx.fillStyle = d.hasLog ? (d.onTarget ? '#234E3E' : '#D97745') : '#E7E5E4';
          ctx.beginPath();
          ctx.arc(cx + 12, cy + 10, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = d.hasLog ? '#FFFFFF' : '#A8A29E';
          ctx.font = '600 12px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(String(idx + 1), cx + 12, cy + 14);
          ctx.textAlign = 'left';
        });
      } else {
        daysList.forEach((d, idx) => {
          const y = 842 + idx * 20;
          ctx.fillStyle = '#57534E';
          ctx.font = '500 16px system-ui, -apple-system, sans-serif';
          ctx.fillText(`周${WEEKDAYS_MON[idx]} (${d.ymd.slice(5)})`, 80, y);
          ctx.fillStyle = d.hasLog ? (d.onTarget ? '#234E3E' : '#D97745') : '#A8A29E';
          ctx.fillText(
            d.hasLog ? `净 ${Math.round(d.net)} kcal · 运动 -${Math.round(d.burn)}` : '未记录',
            260,
            y,
          );
        });
      }

      ctx.fillStyle = '#A8A29E';
      ctx.font = '500 18px system-ui, -apple-system, sans-serif';
      ctx.fillText('拍卡 CalSnap · 极简饮食与运动手账', 48, 1014);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/png'),
      );
      if (!blob) return;

      const file = new File([blob], `calsnap-report-${period.start}.png`, {
        type: 'image/png',
      });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: `拍卡复盘 ${period.label}` });
        return;
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `calsnap-report-${period.start}.png`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/25 backdrop-blur-xs sm:items-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] bg-[#F7F5F0] text-stone-900 shadow-2xl sm:rounded-[28px]"
      >
        {/* Top Switcher */}
        <div className="relative flex items-center justify-center px-5 pt-4 pb-2.5">
          <div className="inline-flex items-center rounded-full bg-[#ECE9E0] p-1">
            <button
              type="button"
              onClick={() => setTab('week')}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                tab === 'week' ? 'bg-[#234E3E] text-white shadow-xs' : 'text-stone-600'
              }`}
            >
              周报
            </button>
            <button
              type="button"
              onClick={() => setTab('month')}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                tab === 'month' ? 'bg-[#234E3E] text-white shadow-xs' : 'text-stone-600'
              }`}
            >
              月报
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭复盘"
            className="absolute right-4 flex h-8 w-8 items-center justify-center rounded-full bg-white text-stone-500 shadow-xs active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Period Nav */}
        <div className="flex items-center justify-between px-5 pb-3">
          <button
            type="button"
            aria-label="上一周期"
            onClick={() =>
              tab === 'month' ? setMonthOffset((v) => v - 1) : setWeekOffset((v) => v - 1)
            }
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-stone-600 active:scale-95"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <span className="text-sm font-bold text-stone-900">{period.label}</span>

          <button
            type="button"
            aria-label="下一周期"
            disabled={!canGoNext}
            onClick={() =>
              tab === 'month' ? setMonthOffset((v) => v + 1) : setWeekOffset((v) => v + 1)
            }
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-stone-600 active:scale-95 disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3.5 overflow-y-auto px-4 pb-4">
          {/* 1. Persona Ticket Card with Notches & Original SVG Stamp */}
          <div className="relative overflow-hidden rounded-[24px] bg-white shadow-[0_2px_16px_rgba(35,40,32,0.04)]">
            <div className="flex items-center justify-between bg-[#234E3E] px-4 py-2 text-[11px] font-medium text-[#F7F5F0]">
              <span>{tab === 'week' ? '健康周报' : '健康月报'} · {period.label}</span>
              <span className="font-semibold tracking-wider opacity-85">CalSnap</span>
            </div>

            <div className="relative p-4">
              {/* Decorative Ticket Notches */}
              <span
                aria-hidden="true"
                className="absolute -bottom-2.5 -left-2.5 h-5 w-5 rounded-full bg-[#F7F5F0]"
              />
              <span
                aria-hidden="true"
                className="absolute -right-2.5 -bottom-2.5 h-5 w-5 rounded-full bg-[#F7F5F0]"
              />

              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="text-2xl font-bold tracking-tight text-[#234E3E]">
                    {persona.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-stone-500">
                    {persona.quote}
                  </p>
                </div>

                {/* Original CalSnap SVG Stamp */}
                <svg
                  className="h-14 w-14 shrink-0 -rotate-12 opacity-85"
                  viewBox="0 0 64 64"
                  aria-hidden="true"
                >
                  <circle
                    cx="32"
                    cy="32"
                    r="28"
                    fill="none"
                    stroke="#234E3E"
                    strokeWidth="1.5"
                    strokeDasharray="3 2"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r="22"
                    fill="none"
                    stroke="#D97745"
                    strokeWidth="1.2"
                  />
                  <text
                    x="32"
                    y="35"
                    textAnchor="middle"
                    fill="#234E3E"
                    fontSize="10"
                    fontWeight="700"
                    letterSpacing="1"
                  >
                    {persona.stampLabel}
                  </text>
                </svg>
              </div>

              <div className="mt-3.5 flex flex-wrap gap-1.5">
                {persona.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-lg bg-stone-900 px-2.5 py-1 text-[11px] font-semibold text-[#F7F5F0]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* 2. Weight Trend Card */}
          <div className="rounded-[24px] bg-white p-4 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Scale className="h-4 w-4 text-[#5B8291]" />
                <span className="text-xs font-semibold text-stone-700">体重趋势</span>
              </div>
              {stats.weightDelta !== null && (
                <div className="flex items-baseline gap-2">
                  <span
                    className={`text-base font-bold tabular-nums ${
                      stats.weightDelta <= 0 ? 'text-[#234E3E]' : 'text-[#D97745]'
                    }`}
                  >
                    {stats.weightDelta > 0 ? `+${stats.weightDelta}` : stats.weightDelta} kg
                  </span>
                  {stats.weightRiceBowls > 0 && (
                    <span className="text-[11px] text-stone-400">
                      ≈ {stats.weightRiceBowls} 碗米饭
                    </span>
                  )}
                </div>
              )}
            </div>
            <WeightTrendChart logs={weightLogs} />
          </div>

          {/* 3. Summary Metrics Card */}
          <div className="rounded-[24px] bg-white p-4 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#F7F5F0] p-3">
                <p className="text-[11px] text-stone-500">打卡 / 达标</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-stone-900">
                  {stats.loggedDays}
                  <span className="text-xs font-normal text-stone-400"> 天</span>
                  <span className="mx-1 text-stone-300">·</span>
                  <span className="text-[#234E3E]">{stats.onTargetDays}</span>
                  <span className="text-xs font-normal text-stone-400"> 达标</span>
                </p>
              </div>

              <div className="rounded-2xl bg-[#F7F5F0] p-3">
                <p className="text-[11px] text-stone-500">日均净摄入</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-[#5B8291]">
                  {stats.avgNet}{' '}
                  <span className="text-xs font-normal text-stone-400">kcal</span>
                </p>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between rounded-2xl bg-[#FDF3EC] px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-[#D97745]" />
                <span className="text-xs font-medium text-stone-700">
                  累计运动{' '}
                  <strong className="tabular-nums text-[#D97745]">{stats.totalBurn}</strong>{' '}
                  kcal
                </span>
              </div>
              <span className="text-xs font-semibold text-[#234E3E]">
                🍚 ≈ {stats.riceBowls} 碗米饭
              </span>
            </div>
          </div>

          {/* 4. Calendar or Weekly Breakdown */}
          {tab === 'month' ? (
            <div className="rounded-[24px] bg-white p-4 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
              <div className="grid grid-cols-7 pb-2 text-center text-[11px] font-medium text-stone-400">
                {WEEKDAYS_MON.map((w) => (
                  <span key={w}>{w}</span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: period.firstWeekdayMon }).map((_, i) => (
                  <span key={`pad-${i}`} />
                ))}
                {daysList.map((d, idx) => {
                  const isFuture = d.ymd > todayStr;
                  return (
                    <button
                      key={d.ymd}
                      type="button"
                      disabled={isFuture}
                      onClick={() => {
                        onSelectDate(d.ymd);
                        onClose();
                      }}
                      className={`flex flex-col items-center justify-center rounded-xl py-1.5 transition ${
                        isFuture
                          ? 'opacity-30'
                          : 'active:scale-95 active:bg-[#F7F5F0]'
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                          d.hasLog
                            ? d.onTarget
                              ? 'bg-[#234E3E] text-white'
                              : 'bg-[#D97745] text-white'
                            : 'text-stone-700'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="mt-0.5 h-3 text-[9px] tabular-nums text-stone-400">
                        {d.burn > 0
                          ? `-${Math.round(d.burn)}`
                          : d.hasLog
                            ? `${Math.round(d.net)}`
                            : ''}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex items-center justify-center gap-4 border-t border-[#F1EFE9] pt-2.5 text-[11px] text-stone-400">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#234E3E]" /> 达标
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#D97745]" /> 略超
                </span>
                <span>点击日期可跳转查看</span>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[#F1EFE9] overflow-hidden rounded-[24px] bg-white shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
              {daysList.map((d, idx) => {
                const isFuture = d.ymd > todayStr;
                const summary = dayMap.get(d.ymd);
                return (
                  <button
                    key={d.ymd}
                    type="button"
                    disabled={isFuture}
                    onClick={() => {
                      onSelectDate(d.ymd);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between px-4 py-3 text-left transition active:bg-[#F7F5F0] disabled:opacity-35"
                  >
                    <div>
                      <span className="text-sm font-semibold text-stone-900">
                        周{WEEKDAYS_MON[idx]}
                      </span>
                      <span className="ml-2 text-xs text-stone-400">
                        {d.ymd.slice(5)}
                      </span>
                    </div>

                    {summary?.hasLog ? (
                      <div className="text-right tabular-nums">
                        <span
                          className={`text-sm font-bold ${
                            summary.onTarget ? 'text-[#234E3E]' : 'text-[#D97745]'
                          }`}
                        >
                          净 {Math.round(summary.net)} kcal
                        </span>
                        {summary.burn > 0 && (
                          <span className="ml-2 text-xs text-[#D97745]">
                            运动 -{Math.round(summary.burn)}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-stone-300">未记录</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="border-t border-stone-200/70 bg-white px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleSaveCardImage()}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#234E3E] py-3.5 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            <span>{exporting ? '生成中...' : '保存打卡卡片图'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
