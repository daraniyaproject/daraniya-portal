import { useMemo, useState } from 'react';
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

const VIEW_W = 720;
const VIEW_H = 185;
const PAD = { top: 18, right: 20, bottom: 26, left: 50 };

export function Volume3EquityCard2D({
  vol3,
  loading,
}: Volume3EquityCard2DProps) {
  const [selectedMilestoneId, setSelectedMilestoneId] =
    useState<MilestoneConfig['id']>('2Y');
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);

  const portfolioKey = SERIES_DEFS[0].key;

  const seriesData = useMemo(() => {
    const monthly = vol3?.monthly_2025_2026?.[portfolioKey];
    const baseCap = vol3?.base_capital_usd ?? 2000;
    let cumPct = 0;
    let maxVal = 100;

    const points = MONTHS_24.map((ym) => {
      const cell = monthly?.months?.[ym];
      const ret = cell?.return_pct ?? 0;
      cumPct += ret;
      if (cumPct > maxVal) maxVal = cumPct;
      return {
        month: ym,
        shortLabel: `${ym.slice(2, 4)}/${ym.slice(5, 7)}`,
        monthFa: formatMonthFa(ym),
        monthlyReturn: ret,
        cumPct,
        equityUsd: baseCap * (1 + cumPct / 100),
        trades: cell?.trades ?? 0,
      };
    });

    const yMax = Math.max(420, Math.ceil((maxVal * 1.1) / 50) * 50);
    return {
      points,
      yMax,
      baseCap,
      positiveMonths: monthly?.positive_months ?? 18,
    };
  }, [vol3, portfolioKey]);

  const milestones = useMemo(() => {
    return MILESTONES.map((m) => {
      const stats = vol3?.windows?.[m.windowKey]?.engines?.[portfolioKey];
      const returnPct = stats?.net_return_pct ?? m.fallbackReturn;
      const pf = stats?.profit_factor ?? m.fallbackPf;
      const maxDd = stats?.max_dd_pct ?? m.fallbackDd;
      return {
        ...m,
        returnPct,
        pf,
        maxDd,
      };
    });
  }, [vol3, portfolioKey]);

  const activeMilestone =
    milestones.find((m) => m.id === selectedMilestoneId) ?? milestones[3];
  const activePointIdx =
    hoveredMonthIdx !== null ? hoveredMonthIdx : seriesData.points.length - 1;
  const activePoint = seriesData.points[activePointIdx];

  const plotW = VIEW_W - PAD.left - PAD.right;
  const plotH = VIEW_H - PAD.top - PAD.bottom;

  const toX = (idx: number) =>
    PAD.left + (idx / Math.max(seriesData.points.length - 1, 1)) * plotW;
  const toY = (val: number) =>
    PAD.top + (1 - val / Math.max(seriesData.yMax, 1)) * plotH;

  const linePath = seriesData.points
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.cumPct).toFixed(1)}`,
    )
    .join(' ');

  const areaPath = `${linePath} L ${toX(seriesData.points.length - 1).toFixed(1)} ${toY(0).toFixed(1)} L ${toX(0).toFixed(1)} ${toY(0).toFixed(1)} Z`;

  const startIdx = activeMilestone.startMonthIdx;
  const highlightPoints = seriesData.points.slice(startIdx);
  const highlightLine = highlightPoints
    .map(
      (p, j) =>
        `${j === 0 ? 'M' : 'L'} ${toX(startIdx + j).toFixed(1)} ${toY(p.cumPct).toFixed(1)}`,
    )
    .join(' ');

  const yTicks = [0, 150, 300, 450].filter((v) => v <= seriesData.yMax);

  const handleSvgPointer = (clientX: number, svgEl: SVGSVGElement) => {
    const rect = svgEl.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * VIEW_W;
    const clamped = Math.max(PAD.left, Math.min(VIEW_W - PAD.right, relX));
    const t = (clamped - PAD.left) / plotW;
    const idx = Math.round(t * (seriesData.points.length - 1));
    setHoveredMonthIdx(Math.max(0, Math.min(seriesData.points.length - 1, idx)));
  };

  return (
    <div className="w-full rounded-2xl border border-slate-200/85 dark:border-slate-700/70 bg-white dark:bg-[#070B14] p-4 flex flex-col justify-between gap-3.5">
      {/* Header & Live Hover Readout */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800/80 pb-2.5">
        <div className="text-right">
          <p className="text-xs font-bold text-slate-950 dark:text-white">
            مسیر واقعی رشد تجمعی سبد ۴ موتور (۲۰۲۵–۲۰۲۶)
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-block font-mono" dir="ltr">
              vol3_charts_data.json
            </span>{' '}
            ·{' '}
            <span className="inline-block font-mono tabular-nums" dir="ltr">
              {seriesData.positiveMonths}/24
            </span>{' '}
            ماه مثبت
          </p>
        </div>

        {!loading && activePoint && (
          <div className="text-right">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {activePoint.monthFa}
            </p>
            <p className="text-sm font-bold text-emerald-600 dark:text-[#10B981]">
              <span className="inline-block font-mono tabular-nums" dir="ltr">
                +{activePoint.cumPct.toFixed(2)}%
              </span>{' '}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                (
                <span className="inline-block font-mono tabular-nums" dir="ltr">
                  ${activePoint.equityUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                </span>
                )
              </span>
            </p>
          </div>
        )}
      </div>

      {/* Interactive 2D Equity Curve SVG */}
      {loading ? (
        <div className="h-[155px] rounded-xl shimmer-bar" />
      ) : (
        <div className="w-full" dir="ltr">
          <svg
            viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
            className="w-full h-[155px] sm:h-[175px] select-none cursor-crosshair"
            role="img"
            aria-label="نمودار دوبعدی مسیر رشد تجمعی سرمایه سبد چهار موتور در بازه ۲۰۲۵ تا ۲۰۲۶"
            onPointerMove={(e) => handleSvgPointer(e.clientX, e.currentTarget)}
            onPointerDown={(e) => handleSvgPointer(e.clientX, e.currentTarget)}
            onPointerLeave={() => setHoveredMonthIdx(null)}
          >
            <defs>
              <linearGradient id="vol3EqGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={activeMilestone.accentHex} stopOpacity={0.34} />
                <stop offset="100%" stopColor={activeMilestone.accentHex} stopOpacity={0.02} />
              </linearGradient>
            </defs>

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
                    strokeDasharray={tick === 0 ? undefined : '4 4'}
                  />
                  <text
                    x={PAD.left - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-500 dark:fill-slate-400 font-mono text-[10px]"
                  >
                    {tick === 0 ? '0%' : `+${tick}%`}
                  </text>
                </g>
              );
            })}

            <rect
              x={toX(startIdx)}
              y={PAD.top}
              width={Math.max(toX(seriesData.points.length - 1) - toX(startIdx), 2)}
              height={plotH}
              fill={activeMilestone.accentHex}
              fillOpacity={0.09}
            />
            <line
              x1={toX(startIdx)}
              y1={PAD.top}
              x2={toX(startIdx)}
              y2={VIEW_H - PAD.bottom}
              stroke={activeMilestone.accentHex}
              strokeWidth={1.2}
              strokeDasharray="3 3"
            />

            <path d={areaPath} fill="url(#vol3EqGrad)" />
            <path
              d={linePath}
              fill="none"
              stroke="currentColor"
              className="text-slate-400/55 dark:text-slate-600"
              strokeWidth={1.8}
              strokeLinejoin="round"
            />
            <path
              d={highlightLine}
              fill="none"
              stroke={activeMilestone.accentHex}
              strokeWidth={2.8}
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            <line
              x1={toX(activePointIdx)}
              y1={PAD.top}
              x2={toX(activePointIdx)}
              y2={VIEW_H - PAD.bottom}
              stroke={activeMilestone.accentHex}
              strokeWidth={1.2}
              strokeDasharray="3 3"
              strokeOpacity={0.75}
            />
            <circle
              cx={toX(activePointIdx)}
              cy={toY(activePoint.cumPct)}
              r={4.5}
              fill="#ffffff"
              stroke={activeMilestone.accentHex}
              strokeWidth={2.2}
            />

            {[0, 5, 11, 12, 17, 20, 23].map((mIdx) => (
              <text
                key={mIdx}
                x={toX(mIdx)}
                y={VIEW_H - 7}
                textAnchor="middle"
                className="fill-slate-500 dark:fill-slate-400 font-mono text-[9.5px]"
              >
                {seriesData.points[mIdx]?.shortLabel}
              </text>
            ))}
          </svg>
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
              onClick={() => setSelectedMilestoneId(m.id)}
              className={`rounded-xl border p-2.5 text-right transition-colors cursor-pointer ${
                isSelected
                  ? 'border-slate-900 dark:border-[#D4AF37] bg-slate-50 dark:bg-slate-900/90'
                  : 'border-slate-200/85 dark:border-slate-800/85 bg-transparent hover:bg-slate-50/70 dark:hover:bg-slate-900/40'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[10.5px]">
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

              <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400 text-right">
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
