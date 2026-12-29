import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Vol3ChartsData } from '../data/types';
import { LUXURY_PALETTE } from '../data/volumes';
import { formatMonthFa, MONTHS_24, SERIES_DEFS } from '../three/charts/chartUtils';

interface Volume3EquityCard2DProps {
  vol3: Vol3ChartsData | null;
  loading: boolean;
}

interface MilestoneConfig {
  id: '3M' | '6M' | '1Y' | '2Y';
  windowKey: string;
  labelFa: string;
  startMonthIdx: number;
  accentHex: string;
  fallbackReturn: number;
  fallbackPf: number;
  fallbackDd: number;
}

const MILESTONES: MilestoneConfig[] = [
  {
    id: '3M',
    windowKey: '3M_Oct_Dec_2026',
    labelFa: 'سه‌ماهه اخیر',
    startMonthIdx: 21,
    accentHex: LUXURY_PALETTE.iceCyan,
    fallbackReturn: 152.85,
    fallbackPf: 1.94,
    fallbackDd: 7.89,
  },
  {
    id: '6M',
    windowKey: '6M_Jul_Dec_2026',
    labelFa: 'شش‌ماهه دوم ۲۰۲۶',
    startMonthIdx: 18,
    accentHex: LUXURY_PALETTE.emeraldJade,
    fallbackReturn: 189.81,
    fallbackPf: 1.66,
    fallbackDd: 15.57,
  },
  {
    id: '1Y',
    windowKey: '1Y_2026',
    labelFa: 'سال کامل ۲۰۲۶',
    startMonthIdx: 12,
    accentHex: LUXURY_PALETTE.champagneGold,
    fallbackReturn: 308.65,
    fallbackPf: 1.73,
    fallbackDd: 15.57,
  },
  {
    id: '2Y',
    windowKey: '2Y_Common_2025_2026',
    labelFa: 'دوساله ۲۰۲۵–۲۰۲۶',
    startMonthIdx: 0,
    accentHex: LUXURY_PALETTE.amethyst,
    fallbackReturn: 391.86,
    fallbackPf: 1.65,
    fallbackDd: 18.47,
  },
];

const MONTH_SHORT_FA: Record<string, string> = {
  '01': 'ژانویه',
  '02': 'فوریه',
  '03': 'مارس',
  '04': 'آوریل',
  '05': 'مه',
  '06': 'ژوئن',
  '07': 'ژوئیه',
  '08': 'اوت',
  '09': 'سپتامبر',
  '10': 'اکتبر',
  '11': 'نوامبر',
  '12': 'دسامبر',
};

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
const toFaDigits = (s: string) => s.replace(/\d/g, (d) => FA_DIGITS[Number(d)]);

/** «ژوئن ۲۵» — Gregorian month name in Persian + two-digit year. */
function shortMonthFa(ym: string): string {
  const [year, mm] = ym.split('-');
  return `${MONTH_SHORT_FA[mm] ?? mm} ${toFaDigits(year.slice(2))}`;
}

interface EquityPoint {
  month: string;
  monthFa: string;
  shortFa: string;
  monthlyReturn: number;
  monthlyUsd: number;
  cumPct: number;
  equityUsd: number;
}

export function Volume3EquityCard2D({
  vol3,
  loading,
}: Volume3EquityCard2DProps) {
  const [selectedMilestoneId, setSelectedMilestoneId] =
    useState<MilestoneConfig['id']>('2Y');
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(360);
  const uid = useId().replace(/:/g, '');

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w && w > 0) setWidth(Math.round(w));
    });
    ro.observe(el);
    setWidth(Math.round(el.getBoundingClientRect().width) || 360);
    return () => ro.disconnect();
  }, [loading]);

  const portfolioKey = SERIES_DEFS[0].key;

  const seriesData = useMemo(() => {
    const monthly = vol3?.monthly_2025_2026?.[portfolioKey];
    const baseCap = vol3?.base_capital_usd ?? 2000;
    // Compounded equity: each month adds its audited dollar result (usd_on_2000)
    // to the running equity, so the curve ends at the audited +391.86% / $9,837.
    let equity = baseCap;

    const points: EquityPoint[] = MONTHS_24.map((ym) => {
      const cell = monthly?.months?.[ym];
      const ret = cell?.return_pct ?? 0;
      const usd = cell?.usd_on_2000 ?? (baseCap * ret) / 100;
      equity += usd;
      return {
        month: ym,
        monthFa: formatMonthFa(ym),
        shortFa: shortMonthFa(ym),
        monthlyReturn: ret,
        monthlyUsd: usd,
        cumPct: (equity / baseCap - 1) * 100,
        equityUsd: equity,
      };
    });

    const maxVal = Math.max(...points.map((p) => p.cumPct), 0);
    const yMax = Math.ceil((maxVal * 1.08) / 50) * 50;

    // Largest peak-to-trough stretch on month-end equity.
    let peakIdx = 0;
    let best = { peak: 0, trough: 0, depth: 0 };
    points.forEach((p, i) => {
      if (p.equityUsd > points[peakIdx].equityUsd) peakIdx = i;
      const depth = ((points[peakIdx].equityUsd - p.equityUsd) / points[peakIdx].equityUsd) * 100;
      if (depth > best.depth) best = { peak: peakIdx, trough: i, depth };
    });
    // Recovery: first month after the trough that regains the prior peak.
    let recovery = points.length - 1;
    for (let i = best.trough; i < points.length; i++) {
      if (points[i].equityUsd >= points[best.peak].equityUsd) {
        recovery = i;
        break;
      }
    }

    let highIdx = 0;
    points.forEach((p, i) => {
      if (p.cumPct > points[highIdx].cumPct) highIdx = i;
    });

    return {
      points,
      yMax,
      baseCap,
      positiveMonths: monthly?.positive_months ?? points.filter((p) => p.monthlyReturn > 0).length,
      drawdown: { ...best, recovery },
      highIdx,
    };
  }, [vol3, portfolioKey]);

  const milestones = useMemo(() => {
    return MILESTONES.map((m) => {
      const stats = vol3?.windows?.[m.windowKey]?.engines?.[portfolioKey];
      return {
        ...m,
        returnPct: stats?.net_return_pct ?? m.fallbackReturn,
        pf: stats?.profit_factor ?? m.fallbackPf,
        maxDd: stats?.max_dd_pct ?? m.fallbackDd,
      };
    });
  }, [vol3, portfolioKey]);

  const activeMilestone =
    milestones.find((m) => m.id === selectedMilestoneId) ?? milestones[3];

  const narrow = width < 520;
  const tiny = width < 340;
  const VIEW_W = Math.max(width, 280);
  const VIEW_H = narrow ? 300 : 360;
  const PAD = { top: 34, right: narrow ? 14 : 26, bottom: 40, left: narrow ? 46 : 58 };
  const plotW = VIEW_W - PAD.left - PAD.right;
  const plotH = VIEW_H - PAD.top - PAD.bottom;
  const n = seriesData.points.length;

  const toX = (idx: number) => PAD.left + (idx / Math.max(n - 1, 1)) * plotW;
  const toY = (val: number) =>
    PAD.top + (1 - val / Math.max(seriesData.yMax, 1)) * plotH;

  const pts = seriesData.points;
  const linePath = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.cumPct).toFixed(1)}`)
    .join(' ');
  const baseY = toY(0);
  const areaPath = `${linePath} L ${toX(n - 1).toFixed(1)} ${baseY.toFixed(1)} L ${toX(0).toFixed(1)} ${baseY.toFixed(1)} Z`;

  const startIdx = activeMilestone.startMonthIdx;
  const highlightLine = pts
    .slice(startIdx)
    .map((p, j) => `${j === 0 ? 'M' : 'L'} ${toX(startIdx + j).toFixed(1)} ${toY(p.cumPct).toFixed(1)}`)
    .join(' ');

  const yTicks: number[] = [];
  for (let v = 0; v <= seriesData.yMax; v += 100) yTicks.push(v);

  // X ticks: quarterly on wide screens, every half-year on phones.
  const xTickIdx = tiny ? [0, 8, 16, 23] : narrow ? [0, 6, 12, 18, 23] : [0, 3, 6, 9, 12, 15, 18, 21];

  const handleSvgPointer = (clientX: number, svgEl: SVGSVGElement) => {
    const rect = svgEl.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * VIEW_W;
    const clamped = Math.max(PAD.left, Math.min(VIEW_W - PAD.right, relX));
    const t = (clamped - PAD.left) / plotW;
    const idx = Math.round(t * (n - 1));
    setHoveredMonthIdx(Math.max(0, Math.min(n - 1, idx)));
  };

  const dd = seriesData.drawdown;
  const last = pts[n - 1];
  const high = pts[seriesData.highIdx];
  const hover = hoveredMonthIdx !== null ? pts[hoveredMonthIdx] : null;

  // Tooltip placement in CSS pixels (SVG units == CSS px here).
  const tipW = narrow ? 168 : 196;
  const tipH = 92;
  let tipX = 0;
  let tipY = 0;
  if (hoveredMonthIdx !== null) {
    const px = toX(hoveredMonthIdx);
    tipX = px + 12 + tipW > VIEW_W - 4 ? px - 12 - tipW : px + 12;
    tipX = Math.max(4, tipX);
    tipY = Math.max(4, Math.min(toY(pts[hoveredMonthIdx].cumPct) - tipH - 10, VIEW_H - PAD.bottom - tipH));
  }

  const accent = activeMilestone.accentHex;
  const fontTick = narrow ? 12 : 13;

  return (
    <div className="w-full rounded-2xl border border-slate-200/85 dark:border-slate-700/70 bg-white dark:bg-[#070B14] p-3 sm:p-4 flex flex-col justify-between gap-3.5" data-vol3-equity="true">
      {/* Header & current value */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800/80 pb-2.5">
        <div className="text-right">
          <p className="text-sm font-bold text-slate-950 dark:text-white">
            مسیر واقعی رشد تجمعی سبد ۴ موتور (۲۰۲۵–۲۰۲۶)
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-block font-mono tabular-nums" dir="ltr">
              {seriesData.positiveMonths}/24
            </span>{' '}
            ماه مثبت · بازده تجمعی با احتساب سود مرکب
          </p>
        </div>

        {!loading && last && (
          <div className="text-right">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              مقدار کنونی · {last.monthFa}
            </p>
            <p className="text-base font-bold text-emerald-600 dark:text-[#10B981]">
              <span className="inline-block font-mono tabular-nums" dir="ltr">
                +{last.cumPct.toFixed(2)}%
              </span>{' '}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                (
                <span className="inline-block font-mono tabular-nums" dir="ltr">
                  ${last.equityUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                </span>
                )
              </span>
            </p>
          </div>
        )}
      </div>

      {loading ? (
        <div className="h-[280px] rounded-xl shimmer-bar" />
      ) : (
        <div ref={wrapRef} className="relative w-full" dir="ltr">
          <svg
            viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
            width={VIEW_W}
            height={VIEW_H}
            className="block w-full select-none cursor-crosshair touch-pan-y"
            role="img"
            aria-label="نمودار دوبعدی مسیر رشد تجمعی سرمایه سبد چهار موتور در بازه ۲۰۲۵ تا ۲۰۲۶"
            onPointerMove={(e) => handleSvgPointer(e.clientX, e.currentTarget)}
            onPointerDown={(e) => handleSvgPointer(e.clientX, e.currentTarget)}
            onPointerLeave={() => setHoveredMonthIdx(null)}
          >
            <defs>
              <linearGradient id={`eqFill${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity={0.55} />
                <stop offset="45%" stopColor={accent} stopOpacity={0.28} />
                <stop offset="100%" stopColor="#0B1220" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id={`eqLine${uid}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#38BDF8" />
                <stop offset="55%" stopColor="#A78BFA" />
                <stop offset="100%" stopColor="#D4AF37" />
              </linearGradient>
              <linearGradient id={`eqSheen${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffffff" stopOpacity={0.22} />
                <stop offset="100%" stopColor="#ffffff" stopOpacity={0} />
              </linearGradient>
              <clipPath id={`eqReveal${uid}`}>
                <rect x={0} y={0} width={VIEW_W} height={VIEW_H} className="vol3-eq-reveal" />
              </clipPath>
              <filter id={`eqGlow${uid}`} x="-10%" y="-20%" width="120%" height="140%">
                <feGaussianBlur stdDeviation="3" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Y gridlines + % labels */}
            {yTicks.map((tick) => {
              const y = toY(tick);
              return (
                <g key={tick}>
                  <line
                    x1={PAD.left}
                    y1={y}
                    x2={VIEW_W - PAD.right}
                    y2={y}
                    stroke="currentColor"
                    className="text-slate-200 dark:text-slate-800"
                    strokeDasharray={tick === 0 ? undefined : '3 5'}
                  />
                  <text
                    x={PAD.left - 8}
                    y={y + fontTick * 0.36}
                    textAnchor="end"
                    fontSize={fontTick}
                    className="fill-slate-600 dark:fill-slate-300 font-mono"
                  >
                    {tick === 0 ? '0%' : `+${tick}%`}
                  </text>
                </g>
              );
            })}

            {/* Selected window highlight */}
            {startIdx > 0 && (
              <g>
                <rect
                  x={toX(startIdx)}
                  y={PAD.top - 6}
                  width={Math.max(toX(n - 1) - toX(startIdx), 2)}
                  height={plotH + 6}
                  fill={accent}
                  fillOpacity={0.1}
                />
                <line
                  x1={toX(startIdx)}
                  y1={PAD.top - 6}
                  x2={toX(startIdx)}
                  y2={baseY}
                  stroke={accent}
                  strokeWidth={1.4}
                  strokeDasharray="4 4"
                />
                <text
                  x={Math.min(toX(startIdx) + 6, VIEW_W - PAD.right - 4)}
                  y={PAD.top + 8}
                  fontSize={fontTick}
                  fontWeight={700}
                  fill={accent}
                  textAnchor="start"
                  className="font-mono"
                >
                  {activeMilestone.id}
                </text>
              </g>
            )}
            {startIdx === 0 && (
              <rect
                x={PAD.left}
                y={PAD.top - 6}
                width={plotW}
                height={plotH + 6}
                fill={accent}
                fillOpacity={0.05}
              />
            )}

            {/* Max drawdown stretch (month-end equity) */}
            {dd.depth > 0 && (
              <g>
                <rect
                  x={toX(dd.peak)}
                  y={PAD.top - 6}
                  width={Math.max(toX(dd.recovery) - toX(dd.peak), 3)}
                  height={plotH + 6}
                  fill="#F43F5E"
                  fillOpacity={0.13}
                />
                <line
                  x1={toX(dd.peak)}
                  y1={toY(pts[dd.peak].cumPct)}
                  x2={toX(dd.trough)}
                  y2={toY(pts[dd.peak].cumPct)}
                  stroke="#FB7185"
                  strokeWidth={1.2}
                  strokeDasharray="3 3"
                />
              </g>
            )}

            {/* Area + line with draw-in reveal */}
            <g clipPath={`url(#eqReveal${uid})`}>
              <path d={areaPath} fill={`url(#eqFill${uid})`} />
              <path
                d={`${linePath} L ${toX(n - 1).toFixed(1)} ${(toY(pts[n - 1].cumPct) + 26).toFixed(1)} L ${toX(0).toFixed(1)} ${(toY(pts[0].cumPct) + 26).toFixed(1)} Z`}
                fill={`url(#eqSheen${uid})`}
                opacity={0.5}
              />
              <path
                d={linePath}
                fill="none"
                stroke={`url(#eqLine${uid})`}
                strokeWidth={3}
                strokeLinejoin="round"
                strokeLinecap="round"
                filter={`url(#eqGlow${uid})`}
              />
              {startIdx > 0 && (
                <path
                  d={highlightLine}
                  fill="none"
                  stroke={accent}
                  strokeWidth={4}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  opacity={0.95}
                />
              )}

              {/* Monthly markers coloured by month sign */}
              {pts.map((p, i) => (
                <circle
                  key={p.month}
                  cx={toX(i)}
                  cy={toY(p.cumPct)}
                  r={narrow ? 3.2 : 4}
                  fill={p.monthlyReturn < 0 ? '#F43F5E' : '#10B981'}
                  stroke="#070B14"
                  strokeWidth={1.2}
                />
              ))}
            </g>

            {/* Start of the largest month-end drawdown + its depth */}
            {dd.depth > 0 && (() => {
              const px = toX(dd.peak);
              const py = toY(pts[dd.peak].cumPct);
              const fs = fontTick - 1;
              const bandRight = Math.max(toX(dd.recovery), toX(dd.trough));
              const depthText = `−${dd.depth.toFixed(2)}%`;
              return (
                <g pointerEvents="none">
                  <circle cx={px} cy={py} r={6.5} fill="none" stroke="#F8FAFC" strokeWidth={1.6} />
                  {/* Start label: to the right of the marker, just above the curve's low early stretch */}
                  <text
                    x={px + 11}
                    y={py - (narrow ? 56 : 34)}
                    textAnchor="start"
                    fontSize={fs}
                    fontWeight={600}
                    className="fill-slate-700 dark:fill-slate-200"
                    style={{ paintOrder: 'stroke', stroke: 'rgba(7,11,20,0.75)', strokeWidth: 3, strokeLinejoin: 'round' }}
                  >
                    {'\u200F' + 'شروع بزرگ‌ترین افت'}
                  </text>
                  {/* Depth label inside the shaded band, upper area where the curve is far below */}
                  <text
                    x={(px + bandRight) / 2 + (narrow ? 6 : 0)}
                    y={PAD.top + (narrow ? 30 : 34)}
                    textAnchor="middle"
                    fontSize={fs}
                    fontWeight={700}
                    fill="#FB7185"
                    direction="rtl"
                  >
                    <tspan>افت </tspan>
                    <tspan direction="ltr" unicodeBidi="isolate" className="font-mono">
                      {depthText}
                    </tspan>
                  </text>
                </g>
              );
            })()}

            {/* Current value marker */}
            <g>
              <circle cx={toX(n - 1)} cy={toY(last.cumPct)} r={9} fill="#D4AF37" fillOpacity={0.22} />
              <circle cx={toX(n - 1)} cy={toY(last.cumPct)} r={5} fill="#D4AF37" stroke="#FFF7D6" strokeWidth={1.6} />
              <text
                x={toX(n - 1) - 8}
                y={toY(last.cumPct) - 14}
                textAnchor="end"
                fontSize={fontTick}
                fontWeight={700}
                fill="#D4AF37"
                className="font-mono"
              >
                {`+${last.cumPct.toFixed(2)}%`}
              </text>
            </g>
            {seriesData.highIdx !== n - 1 && (
              <text
                x={toX(seriesData.highIdx)}
                y={toY(high.cumPct) - 12}
                textAnchor="middle"
                fontSize={fontTick - 1}
                className="fill-slate-700 dark:fill-slate-200"
              >
                اوج
              </text>
            )}

            {/* Crosshair */}
            {hoveredMonthIdx !== null && hover && (
              <g pointerEvents="none">
                <line
                  x1={toX(hoveredMonthIdx)}
                  y1={PAD.top - 6}
                  x2={toX(hoveredMonthIdx)}
                  y2={baseY}
                  stroke="#E2E8F0"
                  strokeWidth={1.2}
                  strokeDasharray="3 3"
                  strokeOpacity={0.8}
                />
                <line
                  x1={PAD.left}
                  y1={toY(hover.cumPct)}
                  x2={VIEW_W - PAD.right}
                  y2={toY(hover.cumPct)}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                  strokeOpacity={0.45}
                />
                <circle
                  cx={toX(hoveredMonthIdx)}
                  cy={toY(hover.cumPct)}
                  r={6.5}
                  fill="#ffffff"
                  stroke={hover.monthlyReturn < 0 ? '#F43F5E' : '#10B981'}
                  strokeWidth={2.4}
                />
              </g>
            )}

            {/* X labels */}
            {xTickIdx.map((mIdx) => (
              <text
                key={mIdx}
                x={toX(mIdx)}
                y={VIEW_H - 14}
                textAnchor={mIdx === 0 ? 'start' : mIdx === n - 1 ? 'end' : 'middle'}
                fontSize={fontTick}
                className="fill-slate-600 dark:fill-slate-300"
              >
                {'\u200F' + (pts[mIdx]?.shortFa ?? '')}
              </text>
            ))}
          </svg>

          {/* Glass tooltip */}
          {hoveredMonthIdx !== null && hover && (
            <div
              className="pointer-events-none absolute z-10 rounded-xl border border-slate-300/80 dark:border-slate-600/70 bg-white/95 dark:bg-[#0a101d]/95 px-3 py-2 text-right shadow-lg"
              style={{ left: tipX, top: tipY, width: tipW }}
              dir="rtl"
              data-vol3-eq-tip="true"
            >
              <p className="text-xs font-bold text-slate-950 dark:text-white">{hover.monthFa}</p>
              <div className="mt-1 flex items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-500 dark:text-slate-400">بازده تجمعی</span>
                <span className="inline-block font-mono tabular-nums font-semibold text-emerald-600 dark:text-[#10B981]" dir="ltr">
                  +{hover.cumPct.toFixed(2)}%
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-500 dark:text-slate-400">سرمایه</span>
                <span className="inline-block font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100" dir="ltr">
                  ${hover.equityUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-500 dark:text-slate-400">تغییر ماه</span>
                <span
                  className={`inline-block font-mono tabular-nums font-semibold ${hover.monthlyReturn < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-[#10B981]'}`}
                  dir="ltr"
                >
                  {hover.monthlyReturn > 0 ? '+' : ''}
                  {hover.monthlyReturn.toFixed(2)}%
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Legend */}
      {!loading && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#10B981]" aria-hidden="true" />
            ماه مثبت
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#F43F5E]" aria-hidden="true" />
            ماه منفی
          </span>
          {dd.depth > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-4 rounded-sm bg-[#F43F5E]/30" aria-hidden="true" />
              <span>بزرگ‌ترین افت پایان‌ماه از {pts[dd.peak].shortFa} تا {pts[dd.trough].shortFa}</span>
              <span className="inline-block font-mono tabular-nums" dir="ltr">
                (−{dd.depth.toFixed(2)}%)
              </span>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#D4AF37]" aria-hidden="true" />
            مقدار کنونی
          </span>
        </div>
      )}

      {/* 4 Interactive Audited Milestone KPI Cards (3M, 6M, 1Y, 2Y) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {milestones.map((m) => {
          const isSelected = m.id === selectedMilestoneId;
          return (
            <button
              key={m.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setSelectedMilestoneId(m.id)}
              className={`rounded-xl border p-2.5 text-right transition-colors cursor-pointer ${
                isSelected
                  ? 'border-slate-900 dark:border-[#D4AF37] bg-slate-50 dark:bg-slate-900/90'
                  : 'border-slate-200/85 dark:border-slate-800/85 bg-transparent hover:bg-slate-50/70 dark:hover:bg-slate-900/40'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[11px]">
                <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                  {m.labelFa}
                </span>
                <span
                  className="inline-block font-mono font-bold tabular-nums shrink-0"
                  style={{ color: m.accentHex }}
                  dir="ltr"
                >
                  {m.id}
                </span>
              </div>

              <p className="mt-1 text-sm sm:text-base font-bold text-emerald-600 dark:text-[#10B981] text-right">
                <span className="inline-block font-mono tabular-nums" dir="ltr">
                  +{m.returnPct.toFixed(2)}%
                </span>
              </p>

              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 text-right">
                <span className="inline-block font-mono tabular-nums" dir="ltr">
                  PF {m.pf.toFixed(2)} · DD {m.maxDd.toFixed(2)}%
                </span>
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
