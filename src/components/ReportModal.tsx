import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Flame, Scale, Utensils } from 'lucide-react';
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
      stampLabel: '待盖章',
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
    <div className="relative flex items-center py-1">
      <span
        aria-hidden="true"
        className="h-5 w-2.5 shrink-0 rounded-r-full border-y-2 border-r-2 border-ink bg-paper"
      />
      <div className="mx-2 flex-1 border-t-2 border-dashed border-dash" />
      <span
        aria-hidden="true"
        className="h-5 w-2.5 shrink-0 rounded-l-full border-y-2 border-l-2 border-ink bg-paper"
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
      <div className="py-5 text-center text-xs text-muted">
        本周期暂未记录体重 · 可在「记一笔 → 体重」中随手记一笔
      </div>
    );
  }

  if (logs.length === 1) {
    return (
      <div className="flex items-center justify-between py-3">
        <span className="text-xs font-medium text-muted">{logs[0].date.slice(5)}</span>
        <span className="text-lg font-black tabular-nums text-ink">
          {logs[0].weightKg.toFixed(1)} kg
        </span>
        <span className="text-xs text-muted">再记 1 天生成趋势线</span>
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
        className="stroke-line"
        strokeWidth="1.5"
        strokeDasharray="4 4"
      />
      <polyline
        fill="none"
        className="stroke-ink"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={polyline}
      />
      {points.map((p) => (
        <g key={p.date}>
          <circle
            cx={p.x}
            cy={p.y}
            r="4.5"
            className="fill-stamp stroke-ticket"
            strokeWidth="2"
          />
          <text
            x={p.x}
            y={p.y - 10}
            textAnchor="middle"
            className="fill-ink text-[10px] font-extrabold tabular-nums"
          >
            {p.weightKg.toFixed(1)}
          </text>
          <text
            x={p.x}
            y={height - 4}
            textAnchor="middle"
            className="fill-muted text-[9px] tabular-nums"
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

      const rootStyle = getComputedStyle(document.documentElement);
      const cPaper = rootStyle.getPropertyValue('--color-paper').trim() || '#F7F2E7';
      const cTicket = rootStyle.getPropertyValue('--color-ticket').trim() || '#FFFDF8';
      const cInk = rootStyle.getPropertyValue('--color-ink').trim() || '#171512';
      const cStamp = rootStyle.getPropertyValue('--color-stamp').trim() || '#E8482F';
      const cFat = rootStyle.getPropertyValue('--color-fat').trim() || '#5E7A8A';
      const cLine = rootStyle.getPropertyValue('--color-line').trim() || '#E0D6BF';
      const cMuted = rootStyle.getPropertyValue('--color-muted').trim() || '#7A7264';

      ctx.fillStyle = cPaper;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Hard offset shadow
      ctx.fillStyle = cInk;
      drawRoundedRect(ctx, 52, 56, 662, 920, 26);
      ctx.fill();

      // Ticket surface
      ctx.fillStyle = cTicket;
      ctx.strokeStyle = cInk;
      ctx.lineWidth = 4;
      drawRoundedRect(ctx, 44, 48, 662, 920, 26);
      ctx.fill();
      ctx.stroke();

      // Ticket Header
      ctx.fillStyle = cStamp;
      ctx.font = '800 18px system-ui, -apple-system, sans-serif';
      ctx.fillText(`拍卡 CAL-SNAP · ${tab === 'month' ? '本月食票' : '本周食票'}`, 76, 98);

      ctx.fillStyle = cMuted;
      ctx.font = '600 18px system-ui, -apple-system, sans-serif';
      ctx.fillText(period.label, 520, 98);

      // Persona title & quote
      ctx.fillStyle = cInk;
      ctx.font = '900 48px system-ui, -apple-system, sans-serif';
      ctx.fillText(persona.title, 76, 178);

      ctx.fillStyle = cMuted;
      ctx.font = '500 20px system-ui, -apple-system, sans-serif';
      ctx.fillText(persona.quote.slice(0, 26), 76, 220);

      // Stamp box
      ctx.save();
      ctx.translate(612, 162);
      ctx.rotate((4 * Math.PI) / 180);
      ctx.strokeStyle = cStamp;
      ctx.lineWidth = 3.5;
      drawRoundedRect(ctx, -56, -24, 112, 48, 8);
      ctx.stroke();
      ctx.fillStyle = cStamp;
      ctx.font = '800 20px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(persona.stampLabel, 0, 8);
      ctx.restore();
      ctx.textAlign = 'left';

      // Tags
      let tagX = 76;
      persona.tags.forEach((tag) => {
        ctx.fillStyle = cInk;
        const w = tag.length * 20 + 28;
        drawRoundedRect(ctx, tagX, 254, w, 36, 10);
        ctx.fill();
        ctx.fillStyle = cTicket;
        ctx.font = '700 17px system-ui, -apple-system, sans-serif';
        ctx.fillText(tag, tagX + 14, 278);
        tagX += w + 12;
      });

      // Summary metrics
      const metricItems = [
        { label: '打卡 / 达标', val: `${stats.loggedDays}天 · ${stats.onTargetDays}达标`, color: cInk },
        { label: '日均净摄入', val: `${stats.avgNet} kcal`, color: cFat },
        { label: '累计运动消耗', val: `${stats.totalBurn} kcal`, color: cStamp },
        {
          label: '体重变化',
          val: stats.weightDelta !== null ? `${stats.weightDelta > 0 ? '+' : ''}${stats.weightDelta} kg` : '暂未记录',
          color: cInk,
        },
      ];

      metricItems.forEach((m, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = 80 + col * 320;
        const y = 368 + row * 110;
        ctx.fillStyle = cMuted;
        ctx.font = '600 20px system-ui, -apple-system, sans-serif';
        ctx.fillText(m.label, x, y);

        ctx.fillStyle = m.color;
        ctx.font = '900 34px system-ui, -apple-system, sans-serif';
        ctx.fillText(m.val, x, y + 46);
      });

      // Rice bowl callout
      ctx.fillStyle = cPaper;
      ctx.strokeStyle = cLine;
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, 76, 596, 598, 66, 16);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = cInk;
      ctx.font = '700 22px system-ui, -apple-system, sans-serif';
      ctx.fillText(`累计运动消耗 ≈ ${stats.riceBowls} 碗米饭（150g/碗）`, 104, 637);

      // Footprint
      ctx.fillStyle = cMuted;
      ctx.font = '700 19px system-ui, -apple-system, sans-serif';
      ctx.fillText('每日足迹（印章红达标 · 墨黑已记）', 80, 718);

      if (tab === 'month') {
        daysList.forEach((d, idx) => {
          const pos = period.firstWeekdayMon + idx;
          const col = pos % 7;
          const row = Math.floor(pos / 7);
          const cx = 96 + col * 78;
          const cy = 752 + row * 34;
          ctx.fillStyle = d.hasLog ? (d.onTarget ? cStamp : cInk) : cLine;
          ctx.beginPath();
          ctx.arc(cx + 12, cy + 10, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = d.hasLog ? cTicket : cMuted;
          ctx.font = '700 12px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(String(idx + 1), cx + 12, cy + 14);
          ctx.textAlign = 'left';
        });
      } else {
        daysList.forEach((d, idx) => {
          const y = 762 + idx * 27;
          ctx.fillStyle = cInk;
          ctx.font = '700 17px system-ui, -apple-system, sans-serif';
          ctx.fillText(`周${WEEKDAYS_MON[idx]} (${d.ymd.slice(5)})`, 80, y);
          ctx.fillStyle = d.hasLog ? (d.onTarget ? cStamp : cInk) : cMuted;
          ctx.fillText(
            d.hasLog ? `净 ${Math.round(d.net)} kcal · 运动 -${Math.round(d.burn)}` : '未记录',
            260,
            y,
          );
        });
      }

      ctx.fillStyle = cMuted;
      ctx.font = '600 18px system-ui, -apple-system, sans-serif';
      ctx.fillText('拍卡 CAL-SNAP · 今日食票', 48, 1012);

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
    <div className="flex flex-1 flex-col bg-paper pb-28 text-ink">
      {/* Poster Header + 7/30 Segmented Switcher */}
      <header className="px-5 pt-[max(1rem,calc(0.5rem+env(safe-area-inset-top)))] pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold tracking-[0.14em]">
            <span className="text-ink">拍卡</span>
            <span className="text-stamp">CAL-SNAP</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[34px] items-center gap-0.5 rounded-full border-[1.5px] border-ink bg-ticket py-1 pr-3 pl-2 text-xs font-bold text-ink transition duration-150 active:scale-[0.97]"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>返回</span>
          </button>
        </div>

        <h1 className="mt-2 text-[34px] font-black leading-none tracking-tight text-ink">
          周报<span className="text-stamp">。</span>
        </h1>

        <div className="mt-3.5 grid grid-cols-2 gap-1 rounded-inner border-2 border-ink bg-ticket p-1 shadow-btn">
          <button
            type="button"
            onClick={() => setTab('week')}
            className={`min-h-[42px] rounded-[12px] text-[14px] font-extrabold transition duration-150 active:scale-[0.97] ${
              tab === 'week' ? 'bg-ink text-white' : 'text-muted'
            }`}
          >
            7 天食票
          </button>
          <button
            type="button"
            onClick={() => setTab('month')}
            className={`min-h-[42px] rounded-[12px] text-[14px] font-extrabold transition duration-150 active:scale-[0.97] ${
              tab === 'month' ? 'bg-ink text-white' : 'text-muted'
            }`}
          >
            30 天食票
          </button>
        </div>

        {/* Period Nav */}
        <div className="mt-3 flex items-center justify-between">
          <button
            type="button"
            aria-label="上一周期"
            onClick={() =>
              tab === 'month' ? setMonthOffset((v) => v - 1) : setWeekOffset((v) => v - 1)
            }
            className="flex h-9 w-9 items-center justify-center rounded-full border-[1.5px] border-line bg-ticket text-ink transition duration-150 active:scale-[0.97]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <span className="text-[14px] font-black tabular-nums text-ink">{period.label}</span>

          <button
            type="button"
            aria-label="下一周期"
            disabled={!canGoNext}
            onClick={() =>
              tab === 'month' ? setMonthOffset((v) => v + 1) : setWeekOffset((v) => v + 1)
            }
            className="flex h-9 w-9 items-center justify-center rounded-full border-[1.5px] border-line bg-ticket text-ink transition duration-150 active:scale-[0.97] disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto px-5 pb-4">
        {stats.loggedDays === 0 && (
          <div className="rounded-inner border-[1.5px] border-stamp/50 bg-ticket px-4 py-2 text-center text-xs font-bold text-stamp">
            当前周期暂无记录，记饮食或体重后生成真实统计
          </div>
        )}

        {/* Long Ticket Receipt */}
        <div className="rounded-ticket border-2 border-ink bg-ticket shadow-ticket">
          {/* Ticket Header */}
          <div className="flex items-center justify-between border-b-2 border-ink px-4 py-2.5">
            <span className="text-xs font-extrabold tracking-[0.12em] text-ink">
              拍卡 <span className="text-stamp">CAL-SNAP</span> · {tab === 'week' ? '本周食票' : '本月食票'}
            </span>
            <span className="text-xs font-semibold tabular-nums text-muted">{period.label}</span>
          </div>

          {/* Persona Hero */}
          <div className="px-4 pt-4 pb-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <h3 className="text-[28px] font-black leading-tight tracking-tight text-ink">
                  {persona.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">{persona.quote}</p>
              </div>
              <span className="shrink-0 rotate-[4deg] rounded-stamp border-2 border-stamp bg-ticket px-2.5 py-1 text-xs font-extrabold tracking-widest text-stamp">
                {persona.stampLabel}
              </span>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2">
              <img
                src={`./personas/${persona.key}.jpg`}
                alt={persona.title}
                className="h-28 w-28 shrink-0 object-contain mix-blend-multiply"
              />
              <div className="flex flex-col items-end gap-1.5">
                {persona.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-stamp bg-ink px-2.5 py-1 text-xs font-bold text-white"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <ReceiptDivider />

          {/* Weight Trend */}
          <div className="px-4 py-3">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-ink">
              <Scale className="h-4 w-4 text-stamp" />
              <span>体重趋势</span>
            </div>

            <div className="mt-2.5 flex items-end justify-between">
              <div>
                <p className="text-xs text-muted">体重变化</p>
                <p className="mt-0.5 text-[28px] font-black leading-none tabular-nums text-ink">
                  {stats.weightDelta !== null
                    ? `${stats.weightDelta > 0 ? `+${stats.weightDelta}` : stats.weightDelta}`
                    : '--'}
                  <span className="ml-1 text-xs font-bold text-muted">kg</span>
                </p>
              </div>

              <div className="text-right">
                <p className="text-xs text-muted">运动抵扣</p>
                <p className="mt-0.5 text-[15px] font-black tabular-nums text-stamp">
                  ≈ {stats.riceBowls} 碗米饭
                </p>
              </div>
            </div>

            <WeightTrendChart logs={weightLogs} />
          </div>

          <ReceiptDivider />

          {/* Summary & Daily List */}
          <div className="px-4 pt-2 pb-4">
            <div className="flex items-center gap-1.5 pb-3 text-xs font-extrabold text-ink">
              <Utensils className="h-4 w-4 text-stamp" />
              <span>饮食与运动记录</span>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-inner border-[1.5px] border-line bg-paper/60 p-3 text-center">
              <div>
                <p className="text-xs text-muted">打卡/达标</p>
                <p className="mt-1 text-[16px] font-black tabular-nums text-ink">
                  {stats.loggedDays}
                  <span className="text-muted">/</span>
                  <span className="text-stamp">{stats.onTargetDays}</span>
                </p>
              </div>
              <div>
                <p className="text-xs text-muted">日均净摄入</p>
                <p className="mt-1 text-[16px] font-black tabular-nums text-fat">
                  {stats.avgNet}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted">运动消耗</p>
                <p className="mt-1 inline-flex items-center gap-0.5 text-[16px] font-black tabular-nums text-stamp">
                  <Flame className="h-3.5 w-3.5" />
                  {stats.totalBurn}
                </p>
              </div>
            </div>

            {tab === 'month' ? (
              <div className="mt-4">
                <div className="grid grid-cols-7 pb-1.5 text-center text-xs font-semibold text-muted">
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
                        className={`flex flex-col items-center justify-center rounded-inner py-1 transition ${
                          isFuture ? 'opacity-30' : 'active:scale-[0.97] active:bg-paper'
                        }`}
                      >
                        <span
                          className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                            d.hasLog
                              ? d.onTarget
                                ? 'bg-stamp text-white'
                                : 'bg-ink text-white'
                              : 'text-ink'
                          }`}
                        >
                          {idx + 1}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="mt-3 divide-y divide-line">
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
                      className="flex min-h-[44px] w-full items-center justify-between py-2 text-left transition active:bg-paper/60 disabled:opacity-35"
                    >
                      <div>
                        <span className="text-xs font-extrabold text-ink">
                          周{WEEKDAYS_MON[idx]}
                        </span>
                        <span className="ml-2 text-xs tabular-nums text-muted">
                          {d.ymd.slice(5)}
                        </span>
                      </div>

                      {summary?.hasLog ? (
                        <div className="text-right tabular-nums">
                          <span
                            className={`text-xs font-extrabold ${
                              summary.onTarget ? 'text-stamp' : 'text-ink'
                            }`}
                          >
                            净 {Math.round(summary.net)} kcal
                          </span>
                          {summary.burn > 0 && (
                            <span className="ml-2 text-xs font-bold text-muted">
                              -{Math.round(summary.burn)}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-muted">未记录</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={exporting}
          onClick={() => void handleSaveCardImage()}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border-2 border-ink bg-stamp py-3 text-[15px] font-extrabold text-white shadow-btn transition duration-150 active:scale-[0.97] disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          <span>{exporting ? '生成中...' : '保存长票据分享图'}</span>
        </button>
      </div>
    </div>
  );
}
