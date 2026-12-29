import { useMemo, useState } from 'react';
import type { Vol3ChartsData } from '../../data/types';
import {
  formatMonthFa,
  MONTHS_24,
  SERIES_DEFS,
} from '../../three/charts/chartUtils';

export type Monthly2DMode = 'bars' | 'heatmap';

interface Chart2MonthlyReturns2DProps {
  vol3: Vol3ChartsData;
  mode: Monthly2DMode;
}

const VIEW_W = 1120;
const VIEW_H = 440;
const PAD = { top: 38, right: 24, bottom: 56, left: 60 };

const HEATMAP_ROWS = [
  SERIES_DEFS[1], // E1
  SERIES_DEFS[2], // E2
  SERIES_DEFS[3], // E3
  SERIES_DEFS[4], // E4
  SERIES_DEFS[0], // Portfolio summary row
] as const;

function heatCellStyle(val: number): { bg: string; text: string } {
  if (Math.abs(val) < 0.05) {
    return {
      bg: 'rgba(148, 163, 184, 0.14)',
      text: 'text-slate-600 dark:text-slate-400',
    };
  }
  const intensity = Math.min(Math.abs(val) / 28, 1);
  if (val > 0) {
    const alpha = 0.16 + intensity * 0.62;
    return {
      bg: `rgba(16, 185, 129, ${alpha.toFixed(2)})`,
      text:
        intensity > 0.52
          ? 'text-white font-bold'
          : 'text-emerald-950 dark:text-emerald-100 font-semibold',
    };
  }
  const alpha = 0.16 + intensity * 0.62;
  return {
    bg: `rgba(244, 63, 94, ${alpha.toFixed(2)})`,
    text:
      intensity > 0.5
        ? 'text-white font-bold'
        : 'text-rose-950 dark:text-rose-100 font-semibold',
  };
}

export function Chart2MonthlyReturns2D({
  vol3,
  mode,
}: Chart2MonthlyReturns2DProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [hoveredCell, setHoveredCell] = useState<{
    seriesKey: string;
    seriesLabelFa: string;
    seriesShort: string;
    month: string;
    returnPct: number;
    usdOn2000: number;
    trades: number;
  } | null>(null);

  const portfolioSeries = vol3.monthly_2025_2026[SERIES_DEFS[0].key];

  const barData = useMemo(() => {
    const rows = MONTHS_24.map((ym) => {
      const cell = portfolioSeries?.months?.[ym];
      return {
        month: ym,
        shortLabel: `${ym.slice(2, 4)}/${ym.slice(5, 7)}`,
        monthFa: formatMonthFa(ym),
        returnPct: cell?.return_pct ?? 0,
        usdOn2000: cell?.usd_on_2000 ?? 0,
        trades: cell?.trades ?? 0,
      };
    });

    let maxPos = 10;
    let minNeg = -5;
    for (const r of rows) {
      if (r.returnPct > maxPos) maxPos = r.returnPct;
      if (r.returnPct < minNeg) minNeg = r.returnPct;
    }

    const yMax = Math.ceil((maxPos + 6) / 10) * 10;
    const yMin = Math.floor((minNeg - 4) / 10) * 10;
    return { rows, yMin, yMax };
  }, [portfolioSeries]);

  const activeBar = hoveredIdx !== null ? barData.rows[hoveredIdx] : null;

  if (mode === 'heatmap') {
    return (
      <div className="rounded-2xl border border-slate-200/85 dark:border-slate-800/85 bg-white dark:bg-[#070b14] p-4 sm:p-5 space-y-4">
        {/* Live Cell Readout Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800/80 pb-3 text-xs">
          {hoveredCell ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="font-bold text-slate-950 dark:text-white">
                {formatMonthFa(hoveredCell.month)} ({hoveredCell.seriesShort})
              </span>
              <span className="text-slate-500 dark:text-slate-400">
                بازدهی:{' '}
                <strong
                  className={`inline-block font-mono tabular-nums ${
                    hoveredCell.returnPct >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                  dir="ltr"
                >
                  {hoveredCell.returnPct >= 0 ? '+' : ''}
                  {hoveredCell.returnPct.toFixed(2)}%
                </strong>
              </span>
              <span className="text-slate-500 dark:text-slate-400">
                سود/زیان ($2K):{' '}
                <strong className="inline-block font-mono tabular-nums text-slate-900 dark:text-slate-100" dir="ltr">
                  {hoveredCell.usdOn2000 >= 0 ? '+' : '-'}$
                  {Math.abs(hoveredCell.usdOn2000).toFixed(2)}
                </strong>
              </span>
              <span className="text-slate-500 dark:text-slate-400">
                معاملات:{' '}
                <strong className="inline-block font-mono tabular-nums text-slate-900 dark:text-slate-100" dir="ltr">
                  {hoveredCell.trades}
                </strong>
              </span>
            </div>
          ) : (
            <span className="text-slate-500 dark:text-slate-400">
              ماتریس حرارتی بازدهی ماهانه (۴ موتور E1 تا E4 + سبد ترکیبی × ۲۴ ماه ۲۰۲۵–۲۰۲۶) — نشانگر را روی هر سلول ببرید
            </span>
          )}

          {/* Color Scale Legend */}
          <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400" dir="ltr">
            <span className="font-mono">-20%</span>
            <span className="h-2.5 w-24 rounded-sm bg-gradient-to-r from-rose-500 via-slate-400/30 to-emerald-500" />
            <span className="font-mono">+30%+</span>
          </div>
        </div>

        {/* Scrollable 24-Month Heatmap Grid (LTR chronological left-to-right for institutional clarity) */}
        <div className="relative w-full max-w-full min-w-0 overflow-x-auto pb-1" dir="ltr">
          <table className="w-full min-w-[1060px] border-separate border-spacing-[3px] text-center">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 bg-white dark:bg-[#070b14] px-2.5 py-2 text-left text-[11px] font-semibold text-slate-600 dark:text-slate-300 min-w-[96px]">
                  Engine
                </th>
                {MONTHS_24.map((ym, mIdx) => (
                  <th
                    key={ym}
                    className={`px-1 py-1.5 font-mono text-[10px] font-semibold tabular-nums ${
                      mIdx === 12
                        ? 'text-cyan-600 dark:text-cyan-400 border-l border-slate-300 dark:border-slate-700 pl-2'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <div>{ym.slice(2, 4)}</div>
                    <div>{ym.slice(5, 7)}</div>
                  </th>
                ))}
                <th className="px-2 py-1.5 font-mono text-[10px] font-bold text-slate-700 dark:text-slate-200">
                  Pos/24
                </th>
              </tr>
            </thead>
            <tbody>
              {HEATMAP_ROWS.map((series, rowIdx) => {
                const sData = vol3.monthly_2025_2026[series.key];
                const isPortfolio = series.key === SERIES_DEFS[0].key;
                return (
                  <tr key={series.key} className={isPortfolio ? 'pt-2' : ''}>
                    <td
                      className={`sticky left-0 z-10 bg-white dark:bg-[#070b14] px-2.5 py-2 text-left whitespace-nowrap ${
                        rowIdx === 4
                          ? 'border-t border-slate-300/80 dark:border-slate-700/80'
                          : ''
                      }`}
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-[2px] shrink-0"
                          style={{ backgroundColor: series.colorCss }}
                          aria-hidden="true"
                        />
                        <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                          {series.shortLabel}
                        </span>
                      </div>
                    </td>

                    {MONTHS_24.map((ym) => {
                      const cell = sData?.months?.[ym];
                      const val = cell?.return_pct ?? 0;
                      const style = heatCellStyle(val);
                      const isActive =
                        hoveredCell?.seriesKey === series.key &&
                        hoveredCell?.month === ym;
                      return (
                        <td
                          key={ym}
                          onMouseEnter={() =>
                            setHoveredCell({
                              seriesKey: series.key,
                              seriesLabelFa: series.labelFa,
                              seriesShort: series.shortLabel,
                              month: ym,
                              returnPct: val,
                              usdOn2000: cell?.usd_on_2000 ?? 0,
                              trades: cell?.trades ?? 0,
                            })
                          }
                          onClick={() =>
                            setHoveredCell({
                              seriesKey: series.key,
                              seriesLabelFa: series.labelFa,
                              seriesShort: series.shortLabel,
                              month: ym,
                              returnPct: val,
                              usdOn2000: cell?.usd_on_2000 ?? 0,
                              trades: cell?.trades ?? 0,
                            })
                          }
                          onMouseLeave={() => setHoveredCell(null)}
                          style={{ backgroundColor: style.bg }}
                          className={`rounded-md px-1 py-2.5 font-mono text-[10px] tabular-nums transition-transform cursor-crosshair ${
                            style.text
                          } ${
                            isActive
                              ? 'ring-2 ring-slate-950 dark:ring-white scale-[1.06] z-10 relative'
                              : ''
                          }`}
                        >
                          {val > 0 ? `+${val.toFixed(2)}` : val.toFixed(2)}%
                        </td>
                      );
                    })}

                    <td className="px-2 py-2 font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                      {sData ? `${sData.positive_months}/24` : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Mode: Crisp 2D Zero-Baseline Monthly Bar Chart
  const plotW = VIEW_W - PAD.left - PAD.right;
  const plotH = VIEW_H - PAD.top - PAD.bottom;
  const ySpan = Math.max(barData.yMax - barData.yMin, 1);
  const toY = (v: number) => PAD.top + ((barData.yMax - v) / ySpan) * plotH;
  const zeroY = toY(0);
  const slotW = plotW / barData.rows.length;
  const barW = Math.max(slotW * 0.64, 14);

  const yTicks: number[] = [];
  const step = ySpan > 80 ? 20 : 10;
  for (let v = barData.yMin; v <= barData.yMax; v += step) {
    yTicks.push(v);
  }

  return (
    <div className="rounded-2xl border border-slate-200/85 dark:border-slate-800/85 bg-white dark:bg-[#070b14] p-4 sm:p-5 space-y-3">
      {/* Crosshair Readout Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800/80 pb-2.5 text-xs min-h-[28px]">
        {activeBar ? (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span className="font-bold text-slate-950 dark:text-white">
              {activeBar.monthFa}{' '}
              <span className="font-mono text-slate-500 dark:text-slate-400" dir="ltr">
                ({activeBar.month})
              </span>
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              بازدهی ماهانه:{' '}
              <strong
                className={`inline-block font-mono tabular-nums ${
                  activeBar.returnPct >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
                dir="ltr"
              >
                {activeBar.returnPct >= 0 ? '+' : ''}
                {activeBar.returnPct.toFixed(2)}%
              </strong>
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              سود/زیان روی $2K:{' '}
              <strong className="inline-block font-mono tabular-nums text-slate-900 dark:text-slate-100" dir="ltr">
                {activeBar.usdOn2000 >= 0 ? '+' : '-'}$
                {Math.abs(activeBar.usdOn2000).toFixed(2)}
              </strong>
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              معاملات:{' '}
              <strong className="inline-block font-mono tabular-nums text-slate-900 dark:text-slate-100" dir="ltr">
                {activeBar.trades}
              </strong>
            </span>
          </div>
        ) : (
          <span className="text-slate-500 dark:text-slate-400">
            سبد ترکیبی ۴ موتور (۲۳ چارت) · بازدهی سادهٔ هر ماه روی مبنای $2,000 — نشانگر را روی ستون‌ها حرکت دهید
          </span>
        )}
        <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[2px] bg-emerald-500" />
            ماه سودده
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[2px] bg-rose-500" />
            ماه زیان‌ده
          </span>
        </div>
      </div>

      {/* Crisp SVG Zero-Baseline Bar Chart */}
      <div className="relative w-full overflow-x-auto" dir="ltr">
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          className="w-full min-w-[760px] h-[340px] sm:h-[410px] select-none"
          role="img"
          aria-label="نمودار میله‌ای بازدهی ۲۴ ماهه ۲۰۲۵ تا ۲۰۲۶ سبد دارانیا"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          {/* Horizontal Gridlines */}
          {yTicks.map((tick) => {
            const y = toY(tick);
            const isZero = tick === 0;
            return (
              <g key={tick}>
                <line
                  x1={PAD.left}
                  y1={y}
                  x2={VIEW_W - PAD.right}
                  y2={y}
                  stroke="currentColor"
                  className={
                    isZero
                      ? 'text-slate-500 dark:text-slate-400'
                      : 'text-slate-200 dark:text-slate-800'
                  }
                  strokeWidth={isZero ? 1.5 : 1}
                  strokeDasharray={isZero ? undefined : '4 4'}
                />
                <text
                  x={PAD.left - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 dark:fill-slate-400 font-mono text-[11px]"
                >
                  {tick > 0 ? `+${tick}%` : `${tick}%`}
                </text>
              </g>
            );
          })}

          {/* Year Separator Line between 2025-12 and 2026-01 */}
          <line
            x1={PAD.left + 12 * slotW}
            y1={PAD.top - 10}
            x2={PAD.left + 12 * slotW}
            y2={VIEW_H - PAD.bottom}
            stroke="#38bdf8"
            strokeOpacity={0.35}
            strokeWidth={1.2}
            strokeDasharray="4 4"
          />
          <text
            x={PAD.left + 6 * slotW}
            y={PAD.top - 14}
            textAnchor="middle"
            className="fill-slate-400 dark:fill-slate-500 font-mono text-[11px] font-semibold"
          >
            2025
          </text>
          <text
            x={PAD.left + 18 * slotW}
            y={PAD.top - 14}
            textAnchor="middle"
            className="fill-cyan-600 dark:fill-cyan-400 font-mono text-[11px] font-semibold"
          >
            2026
          </text>

          {/* Bars + Exact Value Labels + Hit Regions */}
          {barData.rows.map((row, idx) => {
            const cx = PAD.left + idx * slotW + slotW / 2;
            const x = cx - barW / 2;
            const valY = toY(row.returnPct);
            const isPos = row.returnPct >= 0;
            const rectY = isPos ? valY : zeroY;
            const rectH = Math.max(Math.abs(valY - zeroY), 2);
            const isHovered = hoveredIdx === idx;
            const labelY = isPos ? rectY - 7 : rectY + rectH + 13;

            return (
              <g
                key={row.month}
                onMouseEnter={() => setHoveredIdx(idx)}
                onClick={() => setHoveredIdx(idx)}
                className="cursor-crosshair"
              >
                {/* Crosshair Highlight Column */}
                {isHovered && (
                  <rect
                    x={PAD.left + idx * slotW}
                    y={PAD.top}
                    width={slotW}
                    height={plotH}
                    fill="#38bdf8"
                    fillOpacity={0.09}
                  />
                )}

                {/* Bar Body */}
                <rect
                  x={x}
                  y={rectY}
                  width={barW}
                  height={rectH}
                  rx={3.5}
                  fill={isPos ? '#10b981' : '#f43f5e'}
                  fillOpacity={hoveredIdx === null || isHovered ? 0.92 : 0.45}
                />

                {/* Exact Value Printed Directly Above/Below Bar */}
                <text
                  x={cx}
                  y={labelY}
                  textAnchor="middle"
                  className={`font-mono text-[9.5px] font-semibold ${
                    isPos
                      ? 'fill-emerald-700 dark:fill-emerald-300'
                      : 'fill-rose-700 dark:fill-rose-300'
                  }`}
                >
                  {isPos ? '+' : ''}
                  {row.returnPct.toFixed(2)}%
                </text>

                {/* X-Axis Month Label */}
                <text
                  x={cx}
                  y={VIEW_H - PAD.bottom + 20}
                  textAnchor="middle"
                  className={`font-mono text-[10px] ${
                    isHovered
                      ? 'fill-slate-950 dark:fill-white font-bold'
                      : 'fill-slate-500 dark:fill-slate-400'
                  }`}
                >
                  {row.shortLabel}
                </text>

                {/* Invisible Full-Height Hit Area */}
                <rect
                  x={PAD.left + idx * slotW}
                  y={PAD.top}
                  width={slotW}
                  height={plotH + 34}
                  fill="transparent"
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
