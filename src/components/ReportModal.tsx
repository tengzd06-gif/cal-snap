import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Flame, Scale, Utensils, X } from 'lucide-react';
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
  key: 'active' | 'protein' | 'solid' | 'ready';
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
      key: 'ready',
      title: '蓄力待发中',
      quote: '拍下第一餐或记一次体重，召唤更轻盈的自己。',
      tags: ['准备就绪', '轻盈启程', '3秒拍卡'],
      stampLabel: 'READY',
    };
  }

  if (totalBurn >= 1200) {
    return {
      key: 'active',
      title: '汗水永动机',
      quote: '你不是在运动，你是在用汗水召唤另一个自己。',
      tags: ['运动热情MAX', '燃脂达人', weightDelta && weightDelta < 0 ? '稳步减重' : '坚持运动'],
      stampLabel: 'ACTIVE',
    };
  }

  if (proteinTarget > 0 && avgProtein >= proteinTarget * 0.85 && loggedDays >= 3) {
    return {
      key: 'protein',
      title: '高蛋白信徒',
      quote: '每一克蛋白质，都在为未来的线条投赞成票。',
      tags: ['蛋白充足', `打卡${loggedDays}天`, '干净饮食'],
      stampLabel: 'PRO',
    };
  }

  if (onTargetDays >= Math.max(2, Math.ceil(loggedDays * 0.7))) {
    return {
      key: 'solid',
      title: '热量精算师',
      quote: '吃得明白、练得踏实，稳稳把节奏握在手里。',
      tags: [`达标${onTargetDays}天`, '自律在线', '节奏大师'],
      stampLabel: 'SOLID',
    };
  }

  return {
    key: 'ready',
    title: '轻盈打卡人',
    quote: '记录本身就是改变的开始，不焦虑、慢慢来。',
    tags: [`记录${loggedDays}天`, '保持觉察', '持续进步'],
    stampLabel: 'KEEP',
  };
}

function ReceiptDivider() {
  return (
    <div className="relative flex h-5 items-center bg-white">
      <span
        aria-hidden="true"
        className="absolute -left-2.5 h-5 w-5 rounded-full bg-[#F7F5F0]"
      />
      <div className="mx-4 w-full border-t border-dashed border-[#E5E1D8]" />
      <span
        aria-hidden="true"
        className="absolute -right-2.5 h-5 w-5 rounded-full bg-[#F7F5F0]"
      />
    </div>
  );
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
        <span className="text-lg font-bold tabular-nums text-[#234E3E]">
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
      <line
        x1={padX}
        y1={padTop + plotH / 2}
        x2={width - padX}
        y2={padTop + plotH / 2}
        stroke="#DCECE8"
        strokeDasharray="3 3"
      />
      <polyline
        fill="none"
        stroke="#234E3E"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={polyline}
      />
      {points.map((p) => (
        <g key={p.date}>
          <circle cx={p.x} cy={p.y} r="4" fill="#FFFFFF" stroke="#234E3E" strokeWidth="2.2" />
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
  const bowlCount = Math.min(5, Math.max(1, Math.round((stats.weightRiceBowls || stats.riceBowls) / 10)));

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

      // Connected white ticket card
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, 44, 48, 662, 920, 32);
      ctx.fill();

      // Pine green banner
      ctx.fillStyle = '#234E3E';
      drawRoundedRect(ctx, 44, 48, 662, 68, 28);
      ctx.fill();
      ctx.fillRect(44, 88, 662, 28);

      ctx.fillStyle = '#F7F5F0';
      ctx.font = '600 22px system-ui, -apple-system, sans-serif';
      ctx.fillText(`健康${tab === 'month' ? '月报' : '周报'}  ${period.label}`, 76, 91);
      ctx.fillText('拍卡 CalSnap', 540, 91);

      // Persona title & quote
      ctx.fillStyle = '#234E3E';
      ctx.font = '700 44px system-ui, -apple-system, sans-serif';
      ctx.fillText(persona.title, 76, 182);

      ctx.fillStyle = '#57534E';
      ctx.font = '500 20px system-ui, -apple-system, sans-serif';
      ctx.fillText(persona.quote.slice(0, 26), 76, 224);
      if (persona.quote.length > 26) {
        ctx.fillText(persona.quote.slice(26), 76, 252);
      }

      // Tags
      let tagX = 76;
      persona.tags.forEach((tag) => {
        ctx.fillStyle = '#1C1917';
        const w = tag.length * 20 + 28;
        drawRoundedRect(ctx, tagX, 278, w, 36, 10);
        ctx.fill();
        ctx.fillStyle = '#F7F5F0';
        ctx.font = '600 17px system-ui, -apple-system, sans-serif';
        ctx.fillText(tag, tagX + 14, 302);
        tagX += w + 12;
      });

      // Summary section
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
        const y = 390 + row * 110;
        ctx.fillStyle = '#78716C';
        ctx.font = '500 20px system-ui, -apple-system, sans-serif';
        ctx.fillText(m.label, x, y);

        ctx.fillStyle = m.color;
        ctx.font = '700 34px system-ui, -apple-system, sans-serif';
        ctx.fillText(m.val, x, y + 46);
      });

      ctx.fillStyle = '#EEF7F5';
      drawRoundedRect(ctx, 76, 614, 598, 66, 18);
      ctx.fill();
      ctx.fillStyle = '#234E3E';
      ctx.font = '600 22px system-ui, -apple-system, sans-serif';
      ctx.fillText(
        `累计运动消耗 ≈ ${stats.riceBowls} 碗米饭（150g/碗）`,
        104,
        655,
      );

      // Footprint
      ctx.fillStyle = '#78716C';
      ctx.font = '600 19px system-ui, -apple-system, sans-serif';
      ctx.fillText('每日足迹（深松针绿达标 · 焦糖橙略超）', 80, 730);

      if (tab === 'month') {
        daysList.forEach((d, idx) => {
          const pos = period.firstWeekdayMon + idx;
          const col = pos % 7;
          const row = Math.floor(pos / 7);
          const cx = 96 + col * 78;
          const cy = 762 + row * 34;
          ctx.fillStyle = d.hasLog ? (d.onTarget ? '#234E3E' : '#D97745') : '#E7E5E4';
          ctx.beginPath();
          ctx.arc(cx + 12, cy + 10, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = d.hasLog ? '#FFFFFF' : '#A8A29E';
          ctx.font = '600 12px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(String(idx + 1), cx + 12, cy + 14);
          ctx.textAlign = 'left';
        });
      } else {
        daysList.forEach((d, idx) => {
          const y = 768 + idx * 26;
          ctx.fillStyle = '#57534E';
          ctx.font = '500 17px system-ui, -apple-system, sans-serif';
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
      ctx.fillText('拍卡 CalSnap · 极简饮食与运动手账', 48, 1012);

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
        className="flex h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] bg-[#F7F5F0] text-stone-900 shadow-2xl sm:rounded-[28px]"
      >
        {/* Top Switcher */}
        <div className="relative flex items-center justify-center px-5 pt-4 pb-2">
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
        <div className="flex items-center justify-between px-5 pb-2.5">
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

        <div className="flex-1 space-y-3 overflow-y-auto px-4 pb-5">
          {stats.loggedDays === 0 && (
            <div className="rounded-full bg-[#FBEBD4] px-4 py-1.5 text-center text-[11px] font-medium text-[#9A5B25]">
              当前暂无记录，记录饮食或体重后将生成真实统计
            </div>
          )}

          {/* Continuous Connected Long Receipt Ticket */}
          <div className="overflow-hidden rounded-[26px] bg-white shadow-[0_4px_24px_rgba(35,40,32,0.06)]">
            {/* Section 1: Banner + Dot-Matrix Persona */}
            <div
              className="flex items-center justify-between px-4 py-2.5 text-xs font-medium text-[#F7F5F0]"
              style={{
                backgroundColor: '#234E3E',
                backgroundImage:
                  'repeating-linear-gradient(-45deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 8px, transparent 8px, transparent 16px)',
              }}
            >
              <span>
                {tab === 'week' ? '健康周报' : '健康月报'}{' '}
                <strong className="ml-1 font-semibold opacity-90">{period.label}</strong>
              </span>
              <span className="rounded-md bg-white/15 px-2 py-0.5 text-[11px] font-semibold">
                拍卡
              </span>
            </div>

            <div
              className="px-4 pt-4 pb-3"
              style={{
                backgroundImage: 'radial-gradient(#E5E2D9 1px, transparent 1px)',
                backgroundSize: '14px 14px',
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h3 className="text-[26px] font-bold tracking-tight text-[#234E3E] leading-tight">
                    {persona.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-stone-500">
                    {persona.quote}
                  </p>
                </div>

                {/* Original Stamp */}
                <svg
                  className="h-12 w-12 shrink-0 -rotate-12 opacity-75"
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
                  <circle cx="32" cy="32" r="22" fill="none" stroke="#D97745" strokeWidth="1.2" />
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

              {/* Character Illustration + Right-Aligned Staggered Dark-Green Tags */}
              <div className="mt-2 flex items-center justify-between gap-2">
                <img
                  src={`./personas/${persona.key}.jpg`}
                  alt={persona.title}
                  className="h-36 w-36 shrink-0 object-contain mix-blend-multiply"
                />

                <div className="flex flex-col items-end gap-2">
                  {persona.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-r-md border-l-4 border-[#4A7C66] bg-stone-900 px-3 py-1 text-[11px] font-semibold text-[#F7F5F0] shadow-xs"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <ReceiptDivider />

            {/* Section 2: Weight Trend with Soft Mint/Cyan Gradient */}
            <div className="bg-gradient-to-b from-white to-[#EEF7F5] px-4 py-3">
              <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-stone-700">
                <Scale className="h-3.5 w-3.5 text-[#5B8291]" />
                <span>体重趋势</span>
              </div>

              <div className="mt-3 flex items-center justify-between px-1">
                <div>
                  <div className="flex items-baseline gap-1">
                    <span
                      className={`text-2xl font-bold tabular-nums ${
                        stats.weightDelta !== null && stats.weightDelta <= 0
                          ? 'text-[#234E3E]'
                          : 'text-stone-900'
                      }`}
                    >
                      {stats.weightDelta !== null
                        ? `${stats.weightDelta > 0 ? `+${stats.weightDelta}` : stats.weightDelta}`
                        : '--'}
                    </span>
                    <span className="text-xs text-stone-500">kg</span>
                  </div>
                  <p className="text-[11px] text-stone-400">体重变化</p>
                </div>

                <span className="text-lg text-stone-300">≈</span>

                <div className="text-right">
                  <div className="flex items-center justify-end gap-1 text-base leading-none">
                    {Array.from({ length: bowlCount }).map((_, idx) => (
                      <span key={idx} aria-hidden="true">
                        🍚
                      </span>
                    ))}
                  </div>
                  <p className="mt-1 text-[11px] text-stone-500">
                    运动约 {stats.riceBowls} 碗米饭
                  </p>
                </div>
              </div>

              <WeightTrendChart logs={weightLogs} />
            </div>

            <ReceiptDivider />

            {/* Section 3: Diet & Exercise Records + Calendar/Week List */}
            <div className="bg-white px-4 pt-2 pb-4">
              <div className="flex items-center justify-center gap-1.5 pb-3 text-xs font-semibold text-stone-700">
                <Utensils className="h-3.5 w-3.5 text-[#234E3E]" />
                <span>饮食与运动记录</span>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#F7F5F0] p-3 text-center">
                <div>
                  <p className="text-[10px] text-stone-400">打卡 / 达标</p>
                  <p className="mt-0.5 text-sm font-bold tabular-nums text-stone-900">
                    {stats.loggedDays}
                    <span className="text-stone-300">/</span>
                    <span className="text-[#234E3E]">{stats.onTargetDays}</span>
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-stone-400">日均净摄入</p>
                  <p className="mt-0.5 text-sm font-bold tabular-nums text-[#5B8291]">
                    {stats.avgNet}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-stone-400">运动消耗</p>
                  <p className="mt-0.5 inline-flex items-center gap-0.5 text-sm font-bold tabular-nums text-[#D97745]">
                    <Flame className="h-3 w-3" />
                    {stats.totalBurn}
                  </p>
                </div>
              </div>

              {tab === 'month' ? (
                <div className="mt-4">
                  <div className="grid grid-cols-7 pb-1.5 text-center text-[11px] font-medium text-stone-400">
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
                          className={`flex flex-col items-center justify-center rounded-xl py-1 transition ${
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
                </div>
              ) : (
                <div className="mt-3 divide-y divide-[#F1EFE9]">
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
                        className="flex w-full items-center justify-between py-2.5 text-left transition active:bg-[#F7F5F0] disabled:opacity-35"
                      >
                        <div>
                          <span className="text-xs font-semibold text-stone-900">
                            周{WEEKDAYS_MON[idx]}
                          </span>
                          <span className="ml-2 text-[11px] text-stone-400">
                            {d.ymd.slice(5)}
                          </span>
                        </div>

                        {summary?.hasLog ? (
                          <div className="text-right tabular-nums">
                            <span
                              className={`text-xs font-bold ${
                                summary.onTarget ? 'text-[#234E3E]' : 'text-[#D97745]'
                              }`}
                            >
                              净 {Math.round(summary.net)} kcal
                            </span>
                            {summary.burn > 0 && (
                              <span className="ml-2 text-[11px] text-[#D97745]">
                                运动 -{Math.round(summary.burn)}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-stone-300">未记录</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="border-t border-stone-200/70 bg-white px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleSaveCardImage()}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#234E3E] py-3.5 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            <span>{exporting ? '生成中...' : '保存长票据打卡图'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
