import { useMemo, useRef, useState } from 'react';
import type { WebData } from '../../data/types';
import type { ScatterFilterState } from '../../three/charts/chart1ClusteringScatter';
import { CLUSTER_COLORS_CSS } from '../../three/charts/chartUtils';

interface Chart1Scatter2DProps {
  webData: WebData;
  filters: ScatterFilterState;
}

interface Hovered2DPoint {
  chartName: string;
  cluster: number;
  isWin: boolean;
  isOos: boolean;
  netR: number;
  pc1: number;
  pc2: number;
  svgX: number;
  svgY: number;
}

const VIEW_W = 1000;
const VIEW_H = 500;
const PAD = { top: 28, right: 32, bottom: 44, left: 56 };

export function Chart1Scatter2D({ webData, filters }: Chart1Scatter2DProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hovered, setHovered] = useState<Hovered2DPoint | null>(null);

  const plotW = VIEW_W - PAD.left - PAD.right;
  const plotH = VIEW_H - PAD.top - PAD.bottom;

  const { filteredPoints, xMin, xMax, yMin, yMax } = useMemo(() => {
    let minX = -4.2;
    let maxX = 4.2;
    let minY = -4.2;
    let maxY = 4.2;

    const pts: {
      idx: number;
      pc1: number;
      pc2: number;
      cluster: number;
      isWin: boolean;
      isOos: boolean;
      netR: number;
      chartIdx: number;
    }[] = [];

    for (let i = 0; i < webData.trades.length; i++) {
      const [pc1, pc2, cluster, isWin, isOos, netR, chartIdx] = webData.trades[i];
      if (filters.period === 'oos' && isOos !== 1) continue;
      if (filters.period === 'train' && isOos !== 0) continue;
      if (!filters.visibleClusters[cluster]) continue;
      if (filters.chartIdx !== 'all' && filters.chartIdx !== chartIdx) continue;
      if (pc1 < minX) minX = pc1;
      if (pc1 > maxX) maxX = pc1;
      if (pc2 < minY) minY = pc2;
      if (pc2 > maxY) maxY = pc2;
      pts.push({
        idx: i,
        pc1,
        pc2,
        cluster,
        isWin: isWin === 1,
        isOos: isOos === 1,
        netR,
        chartIdx,
      });
    }

    const padX = (maxX - minX) * 0.06;
    const padY = (maxY - minY) * 0.08;
    return {
      filteredPoints: pts,
      xMin: Math.floor(minX - padX),
      xMax: Math.ceil(maxX + padX),
      yMin: Math.floor(minY - padY),
      yMax: Math.ceil(maxY + padY),
    };
  }, [webData, filters]);

  const toX = (pc1: number) =>
    PAD.left + ((pc1 - xMin) / Math.max(xMax - xMin, 1)) * plotW;
  const toY = (pc2: number) =>
    PAD.top + (1 - (pc2 - yMin) / Math.max(yMax - yMin, 1)) * plotH;

  const xTicks = useMemo(() => {
    const out: number[] = [];
    for (let v = Math.ceil(xMin); v <= Math.floor(xMax); v += 2) out.push(v);
    return out;
  }, [xMin, xMax]);

  const yTicks = useMemo(() => {
    const out: number[] = [];
    for (let v = Math.ceil(yMin); v <= Math.floor(yMax); v += 2) out.push(v);
    return out;
  }, [yMin, yMax]);

  const handlePointer = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg || filteredPoints.length === 0) return;
    const rect = svg.getBoundingClientRect();
    const sx = ((clientX - rect.left) / rect.width) * VIEW_W;
    const sy = ((clientY - rect.top) / rect.height) * VIEW_H;

    let bestDistSq = 28 * 28;
    let bestPt: (typeof filteredPoints)[number] | null = null;
    let bestSvgX = 0;
    let bestSvgY = 0;

    for (let i = 0; i < filteredPoints.length; i++) {
      const p = filteredPoints[i];
      const px = toX(p.pc1);
      const py = toY(p.pc2);
      const dx = px - sx;
      const dy = py - sy;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestPt = p;
        bestSvgX = px;
        bestSvgY = py;
      }
    }

    if (bestPt) {
      setHovered({
        chartName: webData.charts[bestPt.chartIdx] ?? `Chart #${bestPt.chartIdx}`,
        cluster: bestPt.cluster,
        isWin: bestPt.isWin,
        isOos: bestPt.isOos,
        netR: bestPt.netR,
        pc1: bestPt.pc1,
        pc2: bestPt.pc2,
        svgX: bestSvgX,
        svgY: bestSvgY,
      });
    } else {
      setHovered(null);
    }
  };

  return (
    <div className="relative h-[420px] sm:h-[500px] lg:h-[530px] w-full overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#070b14]">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        preserveAspectRatio="xMidYMid meet"
        className="h-full w-full select-none cursor-crosshair"
        onPointerMove={(e) => handlePointer(e.clientX, e.clientY)}
        onPointerDown={(e) => handlePointer(e.clientX, e.clientY)}
        onPointerLeave={() => setHovered(null)}
        role="img"
        aria-label="نمودار دوبعدی PC1 در برابر PC2 برای معاملات موتور ۱"
      >
        {/* Gridlines */}
        {xTicks.map((t) => {
          const x = toX(t);
          return (
            <g key={`xt-${t}`}>
              <line
                x1={x}
                y1={PAD.top}
                x2={x}
                y2={VIEW_H - PAD.bottom}
                stroke="currentColor"
                className={
                  t === 0
                    ? 'text-slate-400/70 dark:text-slate-600'
                    : 'text-slate-200/80 dark:text-slate-800/80'
                }
                strokeWidth={t === 0 ? 1.4 : 1}
                strokeDasharray={t === 0 ? undefined : '4 4'}
              />
              <text
                x={x}
                y={VIEW_H - PAD.bottom + 18}
                textAnchor="middle"
                className="fill-slate-500 dark:fill-slate-400 font-mono text-[11px]"
              >
                {t > 0 ? `+${t}` : t}
              </text>
            </g>
          );
        })}

        {yTicks.map((t) => {
          const y = toY(t);
          return (
            <g key={`yt-${t}`}>
              <line
                x1={PAD.left}
                y1={y}
                x2={VIEW_W - PAD.right}
                y2={y}
                stroke="currentColor"
                className={
                  t === 0
                    ? 'text-slate-400/70 dark:text-slate-600'
                    : 'text-slate-200/80 dark:text-slate-800/80'
                }
                strokeWidth={t === 0 ? 1.4 : 1}
                strokeDasharray={t === 0 ? undefined : '4 4'}
              />
              <text
                x={PAD.left - 10}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-500 dark:fill-slate-400 font-mono text-[11px]"
              >
                {t > 0 ? `+${t}` : t}
              </text>
            </g>
          );
        })}

        {/* Axis Titles */}
        <text
          x={PAD.left + plotW / 2}
          y={VIEW_H - 8}
          textAnchor="middle"
          className="fill-slate-600 dark:fill-slate-300 font-mono text-[12px] font-semibold"
        >
          PC1 ({(webData.evr[0] * 100).toFixed(1)}% Variance)
        </text>
        <text
          x={18}
          y={PAD.top + plotH / 2}
          textAnchor="middle"
          transform={`rotate(-90 18 ${PAD.top + plotH / 2})`}
          className="fill-slate-600 dark:fill-slate-300 font-mono text-[12px] font-semibold"
        >
          PC2 ({(webData.evr[1] * 100).toFixed(1)}% Variance)
        </text>

        {/* Filtered Trade Points */}
        {filteredPoints.map((p) => {
          const cx = toX(p.pc1);
          const cy = toY(p.pc2);
          const fill =
            filters.colorMode === 'cluster'
              ? CLUSTER_COLORS_CSS[p.cluster] ?? '#38bdf8'
              : p.isWin
                ? '#10b981'
                : '#f43f5e';
          return (
            <circle
              key={p.idx}
              cx={cx}
              cy={cy}
              r={p.isWin ? 3.5 : 3.0}
              fill={fill}
              fillOpacity={0.78}
            />
          );
        })}

        {/* km4_centroids Crosshairs */}
        {webData.km4_centroids.map(([cxVal, cyVal], cIdx) => {
          if (!filters.visibleClusters[cIdx]) return null;
          const cx = toX(cxVal);
          const cy = toY(cyVal);
          const color = CLUSTER_COLORS_CSS[cIdx] ?? '#38bdf8';
          return (
            <g key={`centroid-${cIdx}`}>
              <circle
                cx={cx}
                cy={cy}
                r={11}
                fill="none"
                stroke={color}
                strokeWidth={2}
                strokeDasharray="3 2"
              />
              <circle cx={cx} cy={cy} r={4.5} fill={color} stroke="#ffffff" strokeWidth={1.5} />
              <rect
                x={cx + 12}
                y={cy - 12}
                width={30}
                height={18}
                rx={5}
                fill="#0b1120"
                fillOpacity={0.86}
                stroke={color}
                strokeWidth={1.2}
              />
              <text
                x={cx + 27}
                y={cy + 1}
                textAnchor="middle"
                className="fill-white font-mono text-[10px] font-bold"
              >
                C{cIdx}
              </text>
            </g>
          );
        })}

        {/* Active Hover Crosshair */}
        {hovered && (
          <g>
            <line
              x1={hovered.svgX}
              y1={PAD.top}
              x2={hovered.svgX}
              y2={VIEW_H - PAD.bottom}
              stroke="#38bdf8"
              strokeWidth={1}
              strokeDasharray="3 3"
              opacity={0.7}
            />
            <line
              x1={PAD.left}
              y1={hovered.svgY}
              x2={VIEW_W - PAD.right}
              y2={hovered.svgY}
              stroke="#38bdf8"
              strokeWidth={1}
              strokeDasharray="3 3"
              opacity={0.7}
            />
            <circle
              cx={hovered.svgX}
              cy={hovered.svgY}
              r={7}
              fill="none"
              stroke="#38bdf8"
              strokeWidth={2}
            />
          </g>
        )}
      </svg>

      {/* Hover Tooltip */}
      {hovered && (
        <div
          className="pointer-events-none absolute top-3 left-3 z-20 w-[236px] rounded-xl border border-slate-300/90 dark:border-slate-700/90 bg-white/95 dark:bg-[#0a101d]/95 p-3 text-xs text-slate-800 dark:text-slate-100 shadow-lg"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-1.5">
            <span className="font-mono font-bold text-slate-950 dark:text-white" dir="ltr">
              {hovered.chartName}
            </span>
            <span
              className="font-mono font-semibold"
              style={{ color: CLUSTER_COLORS_CSS[hovered.cluster] }}
              dir="ltr"
            >
              C{hovered.cluster}
            </span>
          </div>
          <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
            <span className="text-slate-500 dark:text-slate-400">دوره:</span>
            <span className="font-medium text-left">
              {hovered.isOos ? 'آزمون OOS' : 'آموزش Train'}
            </span>
            <span className="text-slate-500 dark:text-slate-400">نتیجه (PnL):</span>
            <span
              className={`font-mono font-semibold text-left tabular-nums ${
                hovered.netR >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
              dir="ltr"
            >
              {hovered.netR >= 0 ? '+' : ''}
              {hovered.netR.toFixed(2)}R ({hovered.isWin ? 'برد' : 'باخت'})
            </span>
            <span className="text-slate-500 dark:text-slate-400">مختصات PCA:</span>
            <span className="font-mono text-left tabular-nums text-slate-700 dark:text-slate-300" dir="ltr">
              {hovered.pc1.toFixed(2)}, {hovered.pc2.toFixed(2)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
