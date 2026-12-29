import { useMemo, useState } from 'react';
import type { EngineWindowStats, Vol3ChartsData } from '../../data/types';
import { SERIES_DEFS, WINDOW_DEFS } from '../../three/charts/chartUtils';

export type ComparisonMetricKey =
  | 'net_return_pct'
  | 'profit_factor'
  | 'max_dd_pct'
  | 'ret_dd';

interface Chart3WindowComparison2DProps {
  vol3: Vol3ChartsData;
  metric: ComparisonMetricKey;
}

type CompactWindowStats = Pick<
  EngineWindowStats,
  | 'trades'
  | 'win_rate_pct'
  | 'profit_factor'
  | 'net_return_pct'
  | 'net_usd_on_2000'
  | 'max_dd_pct'
>;

const VIEW_W = 1080;
const VIEW_H = 440;
const PAD = { top: 44, right: 24, bottom: 60, left: 64 };

function extractMetric(stats: CompactWindowStats, metric: ComparisonMetricKey): number {
  if (metric === 'net_return_pct') return stats.net_return_pct;
  if (metric === 'profit_factor') return stats.profit_factor;
  if (metric === 'max_dd_pct') return stats.max_dd_pct;
  return stats.max_dd_pct > 0 ? stats.net_return_pct / stats.max_dd_pct : 0;
}

function formatMetricShort(val: number, metric: ComparisonMetricKey): string {
  if (metric === 'net_return_pct') {
    return `${val >= 0 ? '+' : ''}${Math.abs(val) >= 100 ? val.toFixed(0) : val.toFixed(1)}%`;
  }
  if (metric === 'max_dd_pct') return `${val.toFixed(1)}%`;
  if (metric === 'profit_factor') return val.toFixed(2);
  return `${val.toFixed(1)}x`;
}

function formatAxisTick(val: number, metric: ComparisonMetricKey): string {
  if (metric === 'net_return_pct' || metric === 'max_dd_pct') return `${val}%`;
  if (metric === 'profit_factor') return val.toFixed(1);
  return `${val}x`;
}

export function Chart3WindowComparison2D({
  vol3,
  metric,
}: Chart3WindowComparison2DProps) {
  const [hovered, setHovered] = useState<{
    windowKey: string;
    windowLabelFa: string;
    seriesKey: string;
    seriesShort: string;
    seriesLabelFa: string;
    colorCss: string;
    stats: CompactWindowStats;
    retDd: number;
  } | null>(null);

  const chartModel = useMemo(() => {
    let rawMax = 0;
    let rawMin = 0;

    const groups = WINDOW_DEFS.map((win) => {
      const winData = vol3.windows[win.key];
      const bars = SERIES_DEFS.map((series) => {
        const stats = winData?.engines?.[series.key] ?? {
          trades: 0,
          win_rate_pct: 0,
          profit_factor: 0,
          net_return_pct: 0,
          net_usd_on_2000: 0,
          max_dd_pct: 0,
        };
        const value = extractMetric(stats, metric);
        const retDd = stats.max_dd_pct > 0 ? stats.net_return_pct / stats.max_dd_pct : 0;
        if (value > rawMax) rawMax = value;
        if (value < rawMin) rawMin = value;
        return { series, stats, value, retDd };
      });
      return { win, bars };
    });

    // Compute clean institutional Y-axis domain
    let yMax = 100;
    let yMin = 0;
    let step = 20;

    if (metric === 'net_return_pct') {
      yMax = Math.ceil((rawMax * 1.12) / 50) * 50;
      yMin = rawMin < 0 ? Math.floor((rawMin - 10) / 50) * 50 : 0;
      step = yMax > 250 ? 100 : 50;
    } else if (metric === 'profit_factor') {
      yMax = Math.max(2.5, Math.ceil((rawMax + 0.35) * 2) / 2);
      yMin = 0;
      step = 0.5;
    } else if (metric === 'max_dd_pct') {
      yMax = Math.max(20, Math.ceil((rawMax + 4) / 5) * 5);
      yMin = 0;
      step = 5;
    } else {
      yMax = Math.max(15, Math.ceil((rawMax + 3) / 5) * 5);
      yMin = rawMin < 0 ? Math.floor((rawMin - 2) / 5) * 5 : 0;
      step = 5;
    }

    const ticks: number[] = [];
    for (let t = yMin; t <= yMax + 0.0001; t += step) {
      ticks.push(Number(t.toFixed(2)));
    }

    return { groups, yMin, yMax, ticks };
  }, [vol3, metric]);

  const plotW = VIEW_W - PAD.left - PAD.right;
  const plotH = VIEW_H - PAD.top - PAD.bottom;
  const ySpan = Math.max(chartModel.yMax - chartModel.yMin, 1);
  const toY = (v: number) => PAD.top + ((chartModel.yMax - v) / ySpan) * plotH;
  const zeroY = toY(0);

  const groupSlotW = plotW / chartModel.groups.length;
  const innerPad = groupSlotW * 0.12;
  const usableGroupW = groupSlotW - innerPad * 2;
  const barGap = 6;
  const barW = (usableGroupW - barGap * (SERIES_DEFS.length - 1)) / SERIES_DEFS.length;

  return (
    <div className="rounded-2xl border border-slate-200/85 dark:border-slate-800/85 bg-white dark:bg-[#070b14] p-4 sm:p-5 space-y-3">
      {/* Live Readout Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800/80 pb-2.5 text-xs min-h-[28px]">
        {hovered ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5 font-bold text-slate-950 dark:text-white">
              <span
                className="inline-block h-2.5 w-2.5 rounded-[2px]"
                style={{ backgroundColor: hovered.colorCss }}
              />
              {hovered.windowLabelFa} · {hovered.seriesLabelFa}
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              بازدهی:{' '}
              <strong className="inline-block font-mono tabular-nums text-emerald-600 dark:text-emerald-400" dir="ltr">
                {hovered.stats.net_return_pct >= 0 ? '+' : ''}
                {hovered.stats.net_return_pct.toFixed(2)}%
              </strong>
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              PF:{' '}
              <strong className="inline-block font-mono tabular-nums text-slate-950 dark:text-white" dir="ltr">
                {hovered.stats.profit_factor.toFixed(2)}
              </strong>
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              MaxDD:{' '}
              <strong className="inline-block font-mono tabular-nums text-rose-600 dark:text-rose-400" dir="ltr">
                {hovered.stats.max_dd_pct.toFixed(2)}%
              </strong>
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              Ret/DD:{' '}
              <strong className="inline-block font-mono tabular-nums text-cyan-600 dark:text-cyan-400" dir="ltr">
                {hovered.retDd.toFixed(2)}
              </strong>
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              معاملات / WR:{' '}
              <strong className="inline-block font-mono tabular-nums text-slate-900 dark:text-slate-200" dir="ltr">
                {hovered.stats.trades} ({hovered.stats.win_rate_pct.toFixed(1)}%)
              </strong>
            </span>
          </div>
        ) : (
          <span className="text-slate-500 dark:text-slate-400">
            مقایسهٔ مستقیم سبد ترکیبی و چهار موتور مستقل در چهار بازهٔ حسابرسی‌شده (3M، 6M، 1Y 2026، 2Y)
          </span>
        )}
      </div>

      {/* Crisp Grouped 2D Bar Chart */}
      <div className="relative w-full overflow-x-auto" dir="ltr">
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          className="w-full min-w-[760px] h-[340px] sm:h-[410px] select-none"
          role="img"
          aria-label="نمودار میله‌ای گروهی مقایسه بازه‌های ۳M تا ۲Y برای سبد و چهار موتور"
          onMouseLeave={() => setHovered(null)}
        >
          {/* Horizontal Gridlines */}
          {chartModel.ticks.map((tick) => {
            const y = toY(tick);
            const isZero = tick === 0;
            const isPfOne = metric === 'profit_factor' && tick === 1;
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
                      : isPfOne
                        ? 'text-amber-500/70'
                        : 'text-slate-200 dark:text-slate-800'
                  }
                  strokeWidth={isZero || isPfOne ? 1.4 : 1}
                  strokeDasharray={isZero ? undefined : '4 4'}
                />
                <text
                  x={PAD.left - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 dark:fill-slate-400 font-mono text-[11px]"
                >
                  {formatAxisTick(tick, metric)}
                </text>
              </g>
            );
          })}

          {/* Grouped Window Columns */}
          {chartModel.groups.map((group, gIdx) => {
            const groupX = PAD.left + gIdx * groupSlotW;
            const groupCenterX = groupX + groupSlotW / 2;

            return (
              <g key={group.win.key}>
                {/* Subtle alternating column backdrop */}
                {gIdx % 2 === 1 && (
                  <rect
                    x={groupX + 4}
                    y={PAD.top}
                    width={groupSlotW - 8}
                    height={plotH}
                    rx={8}
                    className="fill-slate-100/55 dark:fill-slate-900/45"
                  />
                )}

                {group.bars.map((bar, bIdx) => {
                  const bx = groupX + innerPad + bIdx * (barW + barGap);
                  const valY = toY(bar.value);
                  const isPos = bar.value >= 0;
                  const rectY = isPos ? valY : zeroY;
                  const rectH = Math.max(Math.abs(valY - zeroY), 2);
                  const isActive =
                    hovered?.windowKey === group.win.key &&
                    hovered?.seriesKey === bar.series.key;
                  const labelY = isPos ? rectY - 8 : rectY + rectH + 14;

                  return (
                    <g
                      key={`${group.win.key}-${bar.series.key}`}
                      onMouseEnter={() =>
                        setHovered({
                          windowKey: group.win.key,
                          windowLabelFa: group.win.labelFa,
                          seriesKey: bar.series.key,
                          seriesShort: bar.series.shortLabel,
                          seriesLabelFa: bar.series.labelFa,
                          colorCss: bar.series.colorCss,
                          stats: bar.stats,
                          retDd: bar.retDd,
                        })
                      }
                      onClick={() =>
                        setHovered({
                          windowKey: group.win.key,
                          windowLabelFa: group.win.labelFa,
                          seriesKey: bar.series.key,
                          seriesShort: bar.series.shortLabel,
                          seriesLabelFa: bar.series.labelFa,
                          colorCss: bar.series.colorCss,
                          stats: bar.stats,
                          retDd: bar.retDd,
                        })
                      }
                      className="cursor-pointer"
                    >
                      <rect
                        x={bx}
                        y={rectY}
                        width={barW}
                        height={rectH}
                        rx={4}
                        fill={bar.series.colorCss}
                        fillOpacity={hovered === null || isActive ? 0.92 : 0.42}
                        stroke={isActive ? '#ffffff' : 'none'}
                        strokeWidth={isActive ? 1.5 : 0}
                      />

                      {/* Exact Value Printed Directly on Bar */}
                      <text
                        x={bx + barW / 2}
                        y={labelY}
                        textAnchor="middle"
                        className="fill-slate-800 dark:fill-slate-100 font-mono text-[10px] font-bold"
                      >
                        {formatMetricShort(bar.value, metric)}
                      </text>

                      {/* Mini Series Label Under Zero Line */}
                      <text
                        x={bx + barW / 2}
                        y={VIEW_H - PAD.bottom + 16}
                        textAnchor="middle"
                        className="fill-slate-400 dark:fill-slate-500 font-mono text-[9px]"
                      >
                        {bar.series.shortLabel === 'Portfolio'
                          ? 'Port'
                          : bar.series.shortLabel}
                      </text>
                    </g>
                  );
                })}

                {/* Window Title */}
                <text
                  x={groupCenterX}
                  y={VIEW_H - 12}
                  textAnchor="middle"
                  className="fill-slate-900 dark:fill-slate-100 font-mono text-[12px] font-bold"
                >
                  {group.win.shortLabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
