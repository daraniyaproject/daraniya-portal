import { useLayoutEffect, useMemo, useRef, useState } from 'react';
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

function extractMetric(stats: CompactWindowStats, metric: ComparisonMetricKey): number {
  if (metric === 'net_return_pct') return stats.net_return_pct;
  if (metric === 'profit_factor') return stats.profit_factor;
  if (metric === 'max_dd_pct') return stats.max_dd_pct;
  return stats.max_dd_pct > 0 ? stats.net_return_pct / stats.max_dd_pct : 0;
}

function formatMetricShort(val: number, metric: ComparisonMetricKey): string {
  if (metric === 'net_return_pct') {
    return `${val >= 0 ? '+' : ''}${val.toFixed(2)}%`;
  }
  if (metric === 'max_dd_pct') return `${val.toFixed(2)}%`;
  if (metric === 'profit_factor') return val.toFixed(2);
  return `${val.toFixed(2)}`;
}

function formatAxisTick(val: number, metric: ComparisonMetricKey): string {
  if (metric === 'net_return_pct' || metric === 'max_dd_pct') return `${val}%`;
  if (metric === 'profit_factor') return val.toFixed(1);
  return `${val}x`;
}

/** Width of the chart box in CSS pixels, so the SVG is drawn 1:1 and text keeps its size on phones. */
function useBoxWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

// Approximate advance width of one monospace bold glyph, in em.
const MONO_EM = 0.62;

export function Chart3WindowComparison2D({
  vol3,
  metric,
}: Chart3WindowComparison2DProps) {
  const [boxRef, measured] = useBoxWidth();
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

  const W = measured || 1080;
  const narrow = W < 640;
  const nGroups = chartModel.groups.length;
  const nSeries = SERIES_DEFS.length;

  const tickFont = narrow ? 10 : 11;
  const labelFont = narrow ? 10 : 10;
  const longestTick = Math.max(...chartModel.ticks.map((t) => formatAxisTick(t, metric).length));
  const PAD = {
    top: narrow ? 8 : 40,
    right: narrow ? 10 : 24,
    bottom: narrow ? 6 : 60,
    left: Math.ceil(longestTick * tickFont * MONO_EM) + (narrow ? 12 : 16),
  };
  const VIEW_W = W;

  const plotW = VIEW_W - PAD.left - PAD.right;
  const groupSlotW = narrow ? plotW : plotW / nGroups;
  const innerPad = groupSlotW * (narrow ? 0.05 : 0.12);
  const usableGroupW = groupSlotW - innerPad * 2;
  const barGap = narrow ? 8 : 6;
  const barW = (usableGroupW - barGap * (nSeries - 1)) / nSeries;
  const pitch = barW + barGap;

  const labelLens = chartModel.groups.flatMap((g) => g.bars.map((b) => formatMetricShort(b.value, metric).length));
  const maxLabelLen = Math.max(...labelLens, 1);
  const labelTextW = maxLabelLen * labelFont * MONO_EM;
  // Wide screens may turn labels upright when a bar slot is too narrow for them;
  // narrow screens stack the four windows vertically, so every label stays horizontal.
  // Labels are turned upright whenever a bar slot is narrower than the longest label.
  const upright = labelTextW > pitch - 1;
  const stagger = upright && labelFont * 1.25 > pitch ? 2 : 1;
  const labelRoom = (upright ? labelTextW + 8 : labelFont + 10) + (stagger - 1) * (labelFont * 1.3);
  // Negative labels sit below the zero line, so a staggered row needs room under the lowest one.
  const hasPos = chartModel.groups.some((g) => g.bars.some((b) => b.value >= 0));
  const hasNeg = chartModel.groups.some((g) => g.bars.some((b) => b.value < 0));
  const posRoom = hasPos ? labelRoom : 0;
  const negRoom = hasNeg ? labelRoom : 0;

  const ROW_PLOT = 190;
  const ROW_FOOT = 36;
  const rowH = posRoom + ROW_PLOT + negRoom + ROW_FOOT;
  const VIEW_H = narrow ? PAD.top + rowH * nGroups + PAD.bottom : 440;
  const plotH = narrow ? ROW_PLOT : VIEW_H - PAD.top - PAD.bottom - posRoom - negRoom;

  const ySpan = Math.max(chartModel.yMax - chartModel.yMin, 1);
  // yOf maps a value inside the plot band that starts at bandTop.
  const yIn = (v: number, bandTop: number) => bandTop + ((chartModel.yMax - v) / ySpan) * plotH;

  const clampX = (x: number, half: number) => Math.max(half + 1, Math.min(VIEW_W - half - 1, x));

  return (
    <div className="rounded-2xl border border-slate-200/85 dark:border-slate-800/85 bg-white dark:bg-[#070b14] p-3 sm:p-5 space-y-3">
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

      {/* Crisp Grouped 2D Bar Chart, drawn at the container's own width */}
      <div ref={boxRef} className="relative w-full min-w-0" dir="ltr" data-chart3-plot="true">
        {measured > 0 && (
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          width={VIEW_W}
          height={VIEW_H}
          className="block max-w-full select-none"
          style={{ width: VIEW_W, height: VIEW_H }}
          role="img"
          aria-label="نمودار میله‌ای گروهی مقایسه بازه‌های ۳M تا ۲Y برای سبد و چهار موتور"
          onMouseLeave={() => setHovered(null)}
        >
          {chartModel.groups.map((group, gIdx) => {
            const rowTop = narrow ? PAD.top + gIdx * rowH : PAD.top;
            const bandTop = rowTop + posRoom;
            const bandBottom = bandTop + plotH;
            const groupX = narrow ? PAD.left : PAD.left + gIdx * groupSlotW;
            const groupCenterX = groupX + groupSlotW / 2;
            const zeroYs = yIn(0, bandTop);
            const drawGrid = !narrow || true;
            return (
              <g key={group.win.key}>
                {/* Horizontal Gridlines (one set per window row on narrow screens) */}
                {drawGrid && (narrow || gIdx === 0) && chartModel.ticks.map((tick) => {
                  const y = yIn(tick, bandTop);
                  const isZero = tick === 0;
                  const isPfOne = metric === 'profit_factor' && tick === 1;
                  const x2 = narrow ? VIEW_W - PAD.right : VIEW_W - PAD.right;
                  return (
                    <g key={tick}>
                      <line
                        x1={PAD.left}
                        y1={y}
                        x2={x2}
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
                        x={PAD.left - 6}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-500 dark:fill-slate-400 font-mono"
                        fontSize={tickFont}
                      >
                        {formatAxisTick(tick, metric)}
                      </text>
                    </g>
                  );
                })}

                {/* Subtle alternating column backdrop */}
                {!narrow && gIdx % 2 === 1 && (
                  <rect
                    x={groupX + 2}
                    y={PAD.top}
                    width={groupSlotW - 4}
                    height={VIEW_H - PAD.top - PAD.bottom}
                    rx={8}
                    className="fill-slate-100/55 dark:fill-slate-900/45"
                  />
                )}
                {narrow && gIdx % 2 === 1 && (
                  <rect
                    x={PAD.left}
                    y={rowTop}
                    width={plotW}
                    height={rowH - 6}
                    rx={8}
                    className="fill-slate-100/55 dark:fill-slate-900/45"
                  />
                )}

                {group.bars.map((bar, bIdx) => {
                  const bx = groupX + innerPad + bIdx * pitch;
                  const cx = bx + barW / 2;
                  const valY = yIn(bar.value, bandTop);
                  const isPos = bar.value >= 0;
                  const rectY = isPos ? valY : zeroYs;
                  const rectH = Math.max(Math.abs(valY - zeroYs), 2);
                  const isActive =
                    hovered?.windowKey === group.win.key &&
                    hovered?.seriesKey === bar.series.key;
                  const text = formatMetricShort(bar.value, metric);
                  const lift = ((nSeries - 1 - bIdx) % stagger) * (labelFont * 1.3);
                  const short = bar.series.shortLabel === 'Portfolio' ? 'Port' : bar.series.shortLabel;
                  const pick = () =>
                    setHovered({
                      windowKey: group.win.key,
                      windowLabelFa: group.win.labelFa,
                      seriesKey: bar.series.key,
                      seriesShort: bar.series.shortLabel,
                      seriesLabelFa: bar.series.labelFa,
                      colorCss: bar.series.colorCss,
                      stats: bar.stats,
                      retDd: bar.retDd,
                    });

                  return (
                    <g
                      key={`${group.win.key}-${bar.series.key}`}
                      onMouseEnter={pick}
                      onClick={pick}
                      className="cursor-pointer"
                    >
                      {/* Generous hit area for touch */}
                      <rect x={bx - barGap / 2} y={rowTop} width={pitch} height={bandBottom - rowTop + negRoom} fill="transparent" />
                      <rect
                        x={bx}
                        y={rectY}
                        width={barW}
                        height={rectH}
                        rx={Math.min(4, barW / 3)}
                        fill={bar.series.colorCss}
                        fillOpacity={hovered === null || isActive ? 0.92 : 0.42}
                        stroke={isActive ? '#ffffff' : 'none'}
                        strokeWidth={isActive ? 1.5 : 0}
                      />

                      {/* Exact Value Printed Directly on Bar */}
                      {upright ? (
                        (() => {
                          const lx = clampX(cx, labelFont * 0.6);
                          const ly = isPos ? rectY - 5 - lift : rectY + rectH + 5 + lift;
                          return (
                            <text
                              x={lx}
                              y={ly}
                              transform={`rotate(-90 ${lx} ${ly})`}
                              textAnchor={isPos ? 'start' : 'end'}
                              dominantBaseline="middle"
                              className="fill-slate-800 dark:fill-slate-100 font-mono font-bold"
                              fontSize={labelFont}
                            >
                              {text}
                            </text>
                          );
                        })()
                      ) : (
                        <text
                          x={clampX(cx, (text.length * labelFont * MONO_EM) / 2)}
                          y={isPos ? rectY - 7 - lift : rectY + rectH + 13 + lift}
                          textAnchor="middle"
                          className="fill-slate-800 dark:fill-slate-100 font-mono font-bold"
                          fontSize={labelFont}
                        >
                          {text}
                        </text>
                      )}

                      {/* Mini Series Label under the plot band */}
                      <text
                        x={cx}
                        y={bandBottom + negRoom + 14}
                        textAnchor="middle"
                        className="fill-slate-400 dark:fill-slate-500 font-mono"
                        fontSize={narrow ? 10 : 9}
                      >
                        {short}
                      </text>
                    </g>
                  );
                })}

                {/* Window Title */}
                <text
                  x={narrow ? VIEW_W - PAD.right - 4 : groupCenterX}
                  y={narrow ? bandBottom + negRoom + 30 : VIEW_H - 12}
                  textAnchor={narrow ? 'end' : 'middle'}
                  className="fill-slate-900 dark:fill-slate-100 font-mono font-bold"
                  fontSize={narrow ? 11.5 : 12}
                >
                  {group.win.shortLabel}
                </text>
              </g>
            );
          })}
        </svg>
        )}
      </div>
    </div>
  );
}
