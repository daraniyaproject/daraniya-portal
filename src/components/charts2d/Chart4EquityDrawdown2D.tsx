import { useMemo, useState } from 'react';
import type { Vol3ChartsData } from '../../data/types';
import {
  formatMonthFa,
  MONTHS_24,
  SERIES_DEFS,
} from '../../three/charts/chartUtils';

interface Chart4EquityDrawdown2DProps {
  vol3: Vol3ChartsData;
  seriesKey: string;
}

const VIEW_W = 1100;
const EQ_H = 265;
const DD_H = 145;
const PAD_EQ = { top: 26, right: 32, bottom: 18, left: 66 };
const PAD_DD = { top: 14, right: 32, bottom: 36, left: 66 };

export function Chart4EquityDrawdown2D({
  vol3,
  seriesKey,
}: Chart4EquityDrawdown2DProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const seriesDef =
    SERIES_DEFS.find((s) => s.key === seriesKey) ?? SERIES_DEFS[0];

  const model = useMemo(() => {
    const baseCapital = vol3.base_capital_usd || 2000;
    const sData = vol3.monthly_2025_2026[seriesKey];
    // Simple return on the fixed $2,000 base: accumulate the audited dollar
    // result of each month (usd_on_2000). Summing the rounded monthly
    // percentages drifts (portfolio ends at +391.84% instead of +391.86%).
    let equity = baseCapital;
    let peakEquity = baseCapital;
    let maxCum = 20;
    let minCum = 0;
    let maxDd = 4;

    const points = MONTHS_24.map((ym) => {
      const cell = sData?.months?.[ym];
      const monthlyReturnPct = cell?.return_pct ?? 0;
      const trades = cell?.trades ?? 0;
      const usd = cell?.usd_on_2000 ?? (baseCapital * monthlyReturnPct) / 100;
      equity += usd;
      const cumPct = (equity / baseCapital - 1) * 100;
      if (equity > peakEquity) peakEquity = equity;
      // Drawdown as a percentage of the peak equity, same definition as the Volume 3 equity card.
      const drawdownPct = Math.max(0, ((peakEquity - equity) / peakEquity) * 100);
      if (cumPct > maxCum) maxCum = cumPct;
      if (cumPct < minCum) minCum = cumPct;
      if (drawdownPct > maxDd) maxDd = drawdownPct;

      return {
        month: ym,
        shortLabel: `${ym.slice(2, 4)}/${ym.slice(5, 7)}`,
        monthFa: formatMonthFa(ym),
        monthlyReturnPct,
        cumulativeReturnPct: cumPct,
        equityUsd: baseCapital * (1 + cumPct / 100),
        drawdownPct,
        trades,
      };
    });

    const eqMax = Math.ceil((maxCum * 1.1) / 50) * 50;
    const eqMin = minCum < 0 ? Math.floor((minCum - 10) / 25) * 25 : 0;
    const ddMax = Math.max(10, Math.ceil((maxDd * 1.2) / 5) * 5);

    return { points, eqMin, eqMax, ddMax, baseCapital };
  }, [vol3, seriesKey]);

  const activeIdx =
    hoveredIdx !== null ? hoveredIdx : model.points.length - 1;
  const activePoint = model.points[activeIdx];

  const plotW = VIEW_W - PAD_EQ.left - PAD_EQ.right;
  const eqPlotH = EQ_H - PAD_EQ.top - PAD_EQ.bottom;
  const ddPlotH = DD_H - PAD_DD.top - PAD_DD.bottom;

  const toX = (idx: number) =>
    PAD_EQ.left + (idx / Math.max(model.points.length - 1, 1)) * plotW;

  const toEqY = (val: number) =>
    PAD_EQ.top +
    ((model.eqMax - val) / Math.max(model.eqMax - model.eqMin, 1)) * eqPlotH;

  const toDdY = (dd: number) =>
    PAD_DD.top + (dd / Math.max(model.ddMax, 1)) * ddPlotH;

  // Build SVG path strings
  const eqLinePath = model.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toEqY(p.cumulativeReturnPct).toFixed(1)}`)
    .join(' ');

  const eqAreaPath = `${eqLinePath} L ${toX(model.points.length - 1).toFixed(1)} ${toEqY(model.eqMin).toFixed(1)} L ${toX(0).toFixed(1)} ${toEqY(model.eqMin).toFixed(1)} Z`;

  const ddLinePath = model.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toDdY(p.drawdownPct).toFixed(1)}`)
    .join(' ');

  const ddAreaPath = `M ${toX(0).toFixed(1)} ${toDdY(0).toFixed(1)} ${model.points
    .map((p, i) => `L ${toX(i).toFixed(1)} ${toDdY(p.drawdownPct).toFixed(1)}`)
    .join(' ')} L ${toX(model.points.length - 1).toFixed(1)} ${toDdY(0).toFixed(1)} Z`;

  const eqTicks: number[] = [];
  const eqStep = model.eqMax - model.eqMin > 250 ? 100 : 50;
  for (let v = model.eqMin; v <= model.eqMax + 0.01; v += eqStep) {
    eqTicks.push(v);
  }

  const ddTicks = [0, Math.round(model.ddMax / 2), model.ddMax];

  const handleSvgPointer = (clientX: number, svgEl: SVGSVGElement) => {
    const rect = svgEl.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * VIEW_W;
    const clamped = Math.max(PAD_EQ.left, Math.min(VIEW_W - PAD_EQ.right, relX));
    const t = (clamped - PAD_EQ.left) / plotW;
    const idx = Math.round(t * (model.points.length - 1));
    setHoveredIdx(Math.max(0, Math.min(model.points.length - 1, idx)));
  };

  return (
    <div className="rounded-2xl border border-slate-200/85 dark:border-slate-700/70 bg-white dark:bg-[#070B14] p-4 sm:p-5 space-y-3">
      {/* Synchronized Bloomberg-style Readout Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 border-b border-slate-200/80 dark:border-slate-800/80 pb-3">
        <div className="text-right space-y-0.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">ماه انتخاب‌شده</p>
          <p className="text-xs sm:text-sm font-bold text-slate-950 dark:text-white">
            {activePoint.monthFa}
          </p>
        </div>

        <div className="text-right space-y-0.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">بازدهی این ماه</p>
          <p
            className={`text-xs sm:text-sm font-bold ${
              activePoint.monthlyReturnPct >= 0
                ? 'text-emerald-600 dark:text-[#10B981]'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            <span className="inline-block font-mono tabular-nums" dir="ltr">
              {activePoint.monthlyReturnPct >= 0 ? '+' : ''}
              {activePoint.monthlyReturnPct.toFixed(2)}%
            </span>
          </p>
        </div>

        <div className="text-right space-y-0.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">بازدهی تجمعی</p>
          <p className="text-xs sm:text-sm font-bold text-sky-600 dark:text-[#D4AF37]">
            <span className="inline-block font-mono tabular-nums" dir="ltr">
              {activePoint.cumulativeReturnPct >= 0 ? '+' : ''}
              {activePoint.cumulativeReturnPct.toFixed(2)}%
            </span>
          </p>
        </div>

        <div className="text-right space-y-0.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">ارزش سبد ($2K)</p>
          <p className="text-xs sm:text-sm font-bold text-slate-950 dark:text-white">
            <span className="inline-block font-mono tabular-nums" dir="ltr">
              ${activePoint.equityUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}
            </span>
          </p>
        </div>

        <div className="text-right space-y-0.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">افت زیرآب (DD)</p>
          <p className="text-xs sm:text-sm font-bold text-rose-600 dark:text-rose-400">
            <span className="inline-block font-mono tabular-nums" dir="ltr">
              -{activePoint.drawdownPct.toFixed(2)}%
            </span>
          </p>
        </div>

        <div className="text-right space-y-0.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">معاملات ماه</p>
          <p className="text-xs sm:text-sm font-bold text-slate-950 dark:text-white">
            <span className="inline-block font-mono tabular-nums" dir="ltr">
              {activePoint.trades}
            </span>
          </p>
        </div>
      </div>

      {/* Dual Synchronized Panels (Equity Top + Underwater Drawdown Bottom) */}
      <div className="w-full overflow-x-auto space-y-1" dir="ltr">
        {/* Top Panel: Cumulative Equity Curve */}
        <svg
          viewBox={`0 0 ${VIEW_W} ${EQ_H}`}
          className="w-full min-w-[740px] h-[220px] sm:h-[260px] select-none cursor-crosshair block"
          role="img"
          aria-label="نمودار منحنی رشد تجمعی سرمایه ۲۴ ماهه"
          onPointerMove={(e) => handleSvgPointer(e.clientX, e.currentTarget)}
          onPointerDown={(e) => handleSvgPointer(e.clientX, e.currentTarget)}
          onPointerLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id={`eqFill-${seriesKey}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={seriesDef.colorCss} stopOpacity={0.34} />
              <stop offset="100%" stopColor={seriesDef.colorCss} stopOpacity={0.02} />
            </linearGradient>
          </defs>

          {/* Panel Label */}
          <text
            x={PAD_EQ.left + 8}
            y={PAD_EQ.top - 8}
            className="fill-slate-500 dark:fill-slate-400 font-mono text-[10px] font-semibold"
          >
            CUMULATIVE EQUITY ({seriesDef.shortLabel}) · BASE ${model.baseCapital.toLocaleString('en-US')}
          </text>

          {/* Horizontal Gridlines */}
          {eqTicks.map((tick) => {
            const y = toEqY(tick);
            return (
              <g key={tick}>
                <line
                  x1={PAD_EQ.left}
                  y1={y}
                  x2={VIEW_W - PAD_EQ.right}
                  y2={y}
                  stroke="currentColor"
                  className={
                    tick === 0
                      ? 'text-slate-400 dark:text-slate-600'
                      : 'text-slate-200 dark:text-slate-800/90'
                  }
                  strokeWidth={tick === 0 ? 1.2 : 1}
                  strokeDasharray={tick === 0 ? undefined : '4 4'}
                />
                <text
                  x={PAD_EQ.left - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 dark:fill-slate-400 font-mono text-[11px]"
                >
                  {tick > 0 ? `+${tick}%` : `${tick}%`}
                </text>
              </g>
            );
          })}

          {/* Year 2026 Divider */}
          <line
            x1={toX(12)}
            y1={PAD_EQ.top}
            x2={toX(12)}
            y2={EQ_H - PAD_EQ.bottom}
            stroke="#38bdf8"
            strokeOpacity={0.32}
            strokeDasharray="3 4"
          />

          {/* Equity Area & Stroke */}
          <path d={eqAreaPath} fill={`url(#eqFill-${seriesKey})`} />
          <path
            d={eqLinePath}
            fill="none"
            stroke={seriesDef.colorCss}
            strokeWidth={2.6}
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* Monthly Data Dots */}
          {model.points.map((p, i) => (
            <circle
              key={p.month}
              cx={toX(i)}
              cy={toEqY(p.cumulativeReturnPct)}
              r={i === activeIdx ? 5.5 : 2.6}
              fill={i === activeIdx ? '#ffffff' : seriesDef.colorCss}
              stroke={seriesDef.colorCss}
              strokeWidth={i === activeIdx ? 2.5 : 0}
            />
          ))}

          {/* Synchronized Vertical Crosshair */}
          <line
            x1={toX(activeIdx)}
            y1={PAD_EQ.top}
            x2={toX(activeIdx)}
            y2={EQ_H}
            stroke="#38bdf8"
            strokeWidth={1.2}
            strokeDasharray="3 3"
          />

          {/* Exact Value Pill on Active Equity Point */}
          <g
            transform={`translate(${Math.min(
              Math.max(toX(activeIdx) - 42, PAD_EQ.left),
              VIEW_W - PAD_EQ.right - 84,
            )}, ${Math.max(toEqY(activePoint.cumulativeReturnPct) - 30, 4)})`}
          >
            <rect
              width={84}
              height={21}
              rx={5}
              fill="#0b1120"
              fillOpacity={0.92}
              stroke={seriesDef.colorCss}
              strokeWidth={1.2}
            />
            <text
              x={42}
              y={14}
              textAnchor="middle"
              className="fill-white font-mono text-[10.5px] font-bold"
            >
              {activePoint.cumulativeReturnPct >= 0 ? '+' : ''}
              {activePoint.cumulativeReturnPct.toFixed(2)}%
            </text>
          </g>
        </svg>

        {/* Bottom Panel: Synchronized Underwater Drawdown Area */}
        <svg
          viewBox={`0 0 ${VIEW_W} ${DD_H}`}
          className="w-full min-w-[740px] h-[125px] sm:h-[145px] select-none cursor-crosshair block border-t border-slate-200/80 dark:border-slate-800/80"
          role="img"
          aria-label="نمودار افت سرمایه از قله (Underwater Drawdown)"
          onPointerMove={(e) => handleSvgPointer(e.clientX, e.currentTarget)}
          onPointerDown={(e) => handleSvgPointer(e.clientX, e.currentTarget)}
          onPointerLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id={`ddFill-${seriesKey}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f43f5e" stopOpacity={0.14} />
              <stop offset="100%" stopColor="#f43f5e" stopOpacity={0.48} />
            </linearGradient>
          </defs>

          <text
            x={PAD_DD.left + 8}
            y={DD_H - PAD_DD.bottom - 6}
            className="fill-rose-500/85 dark:fill-rose-400/85 font-mono text-[10px] font-semibold"
          >
            UNDERWATER DRAWDOWN (MONTHLY CLOSE)
          </text>

          {/* Horizontal DD Gridlines */}
          {ddTicks.map((tick) => {
            const y = toDdY(tick);
            return (
              <g key={tick}>
                <line
                  x1={PAD_DD.left}
                  y1={y}
                  x2={VIEW_W - PAD_DD.right}
                  y2={y}
                  stroke="currentColor"
                  className={
                    tick === 0
                      ? 'text-slate-400 dark:text-slate-600'
                      : 'text-slate-200 dark:text-slate-800/90'
                  }
                  strokeWidth={tick === 0 ? 1.2 : 1}
                  strokeDasharray={tick === 0 ? undefined : '4 4'}
                />
                <text
                  x={PAD_DD.left - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-rose-600/85 dark:fill-rose-400/85 font-mono text-[10.5px]"
                >
                  {tick === 0 ? '0%' : `-${tick}%`}
                </text>
              </g>
            );
          })}

          {/* Underwater Drawdown Area & Line */}
          <path d={ddAreaPath} fill={`url(#ddFill-${seriesKey})`} />
          <path
            d={ddLinePath}
            fill="none"
            stroke="#f43f5e"
            strokeWidth={2}
            strokeLinejoin="round"
          />

          {/* Synchronized Vertical Crosshair */}
          <line
            x1={toX(activeIdx)}
            y1={0}
            x2={toX(activeIdx)}
            y2={DD_H - PAD_DD.bottom}
            stroke="#38bdf8"
            strokeWidth={1.2}
            strokeDasharray="3 3"
          />

          <circle
            cx={toX(activeIdx)}
            cy={toDdY(activePoint.drawdownPct)}
            r={4.5}
            fill="#ffffff"
            stroke="#f43f5e"
            strokeWidth={2.2}
          />

          {/* X-Axis Month Ticks (every 2 months + active month) */}
          {model.points.map((p, i) => {
            if (i % 2 !== 0 && i !== model.points.length - 1 && i !== activeIdx) {
              return null;
            }
            return (
              <text
                key={`dd-x-${p.month}`}
                x={toX(i)}
                y={DD_H - 10}
                textAnchor="middle"
                className={`font-mono text-[10px] ${
                  i === activeIdx
                    ? 'fill-slate-950 dark:fill-white font-bold'
                    : 'fill-slate-500 dark:fill-slate-400'
                }`}
              >
                {p.shortLabel}
              </text>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
