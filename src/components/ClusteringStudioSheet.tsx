import { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { DaraniyaDatasets, ThemeMode } from '../data/types';
import {
  createClusteringScatterBuilder,
  type ClusteringScatterController,
  type HoveredTradeTooltip,
  type ScatterColorMode,
  type ScatterFilterState,
  type ScatterPeriodFilter,
} from '../three/charts/chart1ClusteringScatter';
import { CLUSTER_COLORS_CSS } from '../three/charts/chartUtils';
import { Chart1Scatter2D } from './charts2d/Chart1Scatter2D';
import { ThreeChartViewport } from './ThreeChartViewport';

interface ClusteringStudioSheetProps {
  theme: ThemeMode;
  data: DaraniyaDatasets | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

type ScatterViewMode = '3d' | '2d';

export function ClusteringStudioSheet({
  theme,
  data,
  loading,
  error,
  onRetry,
}: ClusteringStudioSheetProps) {
  const [viewMode, setViewMode] = useState<ScatterViewMode>('3d');
  const [colorMode, setColorMode] = useState<ScatterColorMode>('cluster');
  const [period, setPeriod] = useState<ScatterPeriodFilter>('all');
  const [visibleClusters, setVisibleClusters] = useState<
    [boolean, boolean, boolean, boolean]
  >([true, true, true, true]);
  const [chartIdx, setChartIdx] = useState<number | 'all'>('all');
  const [hoveredTrade, setHoveredTrade] = useState<HoveredTradeTooltip | null>(null);

  const scatterCtrlRef = useRef<ClusteringScatterController | null>(null);

  const filters: ScatterFilterState = useMemo(
    () => ({
      colorMode,
      period,
      visibleClusters,
      chartIdx,
    }),
    [colorMode, period, visibleClusters, chartIdx],
  );

  // Push filter changes directly to the live InstancedMesh without remounting WebGL
  useEffect(() => {
    scatterCtrlRef.current?.applyFilters(filters);
  }, [filters]);

  useEffect(() => {
    setHoveredTrade(null);
  }, [viewMode]);

  const webData = data?.webData ?? null;

  const filtersRef = useRef<ScatterFilterState>(filters);
  filtersRef.current = filters;

  const builder = useMemo(() => {
    if (!webData) return null;
    return createClusteringScatterBuilder(
      webData,
      filtersRef.current,
      (tip) => setHoveredTrade(tip),
      (ctrl) => {
        scatterCtrlRef.current = ctrl;
        ctrl.applyFilters(filtersRef.current);
      },
    );
  }, [webData]);

  // Compute live quantitative KPIs for currently visible trades
  const filteredSummary = useMemo(() => {
    if (!webData) return null;
    let count = 0;
    let wins = 0;
    let netR = 0;
    let grossWinR = 0;
    let grossLossR = 0;

    for (let i = 0; i < webData.trades.length; i++) {
      const [, , cluster, isWin, isOos, r, cIdx] = webData.trades[i];
      if (period === 'oos' && isOos !== 1) continue;
      if (period === 'train' && isOos !== 0) continue;
      if (!visibleClusters[cluster]) continue;
      if (chartIdx !== 'all' && chartIdx !== cIdx) continue;
      count++;
      if (isWin === 1) wins++;
      netR += r;
      if (r > 0) grossWinR += r;
      else if (r < 0) grossLossR += Math.abs(r);
    }

    const winRate = count > 0 ? (wins / count) * 100 : 0;
    const avgR = count > 0 ? netR / count : 0;
    const profitFactor =
      grossLossR > 0 ? grossWinR / grossLossR : grossWinR > 0 ? 9.99 : 0;

    return {
      count,
      wins,
      winRate,
      netR,
      avgR,
      profitFactor,
    };
  }, [webData, period, visibleClusters, chartIdx]);

  const toggleCluster = (idx: number) => {
    setVisibleClusters((prev) => {
      const next = [...prev] as [boolean, boolean, boolean, boolean];
      next[idx] = !next[idx];
      if (!next[0] && !next[1] && !next[2] && !next[3]) {
        return prev;
      }
      return next;
    });
  };

  const evrPct = webData
    ? `${(webData.evr[0] * 100).toFixed(1)}% / ${(webData.evr[1] * 100).toFixed(1)}%`
    : '23.4% / 12.6%';

  return (
    <section
      id="clustering-studio"
      className="sticky top-0 z-[60] sticky-sheet min-h-[100dvh] w-full rounded-t-[2rem] border-t border-slate-300/80 dark:border-slate-700/60 bg-[#ffffff] dark:bg-[#070B14] pt-20 pb-10 flex flex-col justify-center"
    >
      <div className="mx-auto w-full max-w-[1380px] px-4 sm:px-6 lg:px-8 space-y-5">
        {/* Quiet Unboxed Header Row + 3D / 2D View Switcher */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800/80 pb-4">
          <div className="space-y-1.5 text-right">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-900 dark:text-[#D4AF37]">
                نمودار ۱ · استودیوی خوشه‌بندی موتور ۱
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums" dir="ltr">
                web_data.json · 1,828 Trades · InstancedMesh
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums" dir="ltr">
                PCA EVR {evrPct}
              </span>
            </div>
            <h2 className="text-[clamp(1.45rem,2.4vw,2.1rem)] font-extrabold text-slate-950 dark:text-white [text-wrap:balance]">
              ابر نقطه‌ای ۱٬۸۲۸ معاملهٔ واقعی موتور ۱
            </h2>
          </div>

          {/* 3D vs 2D (PC1 × PC2) Toggle */}
          <div
            role="tablist"
            aria-label="حالت نمایش ابر نقطه‌ای"
            className="flex items-center gap-1 rounded-xl bg-slate-200/75 dark:bg-slate-900/90 border border-slate-300/60 dark:border-slate-800 p-1 self-start lg:self-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === '3d'}
              onClick={() => setViewMode('3d')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === '3d'
                  ? 'bg-white dark:bg-[#11192B] text-slate-950 dark:text-[#D4AF37] shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100'
              }`}
            >
              نمای سه‌بعدی (WebGL)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === '2d'}
              onClick={() => setViewMode('2d')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === '2d'
                  ? 'bg-white dark:bg-[#11192B] text-slate-950 dark:text-[#D4AF37] shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100'
              }`}
            >
              نمای دوبعدی (PC1 × PC2)
            </button>
          </div>
        </div>

        {/* Live Filtered Quantitative KPI Bar (Strictly Right-Aligned in RTL) */}
        {filteredSummary && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#0b1120] p-3.5">
            <div className="text-right space-y-0.5">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                معاملات فعال
              </p>
              <p className="text-base sm:text-lg font-bold text-slate-950 dark:text-white">
                <span className="inline-block font-mono tabular-nums" dir="ltr">
                  {filteredSummary.count.toLocaleString('en-US')}
                </span>
              </p>
            </div>

            <div className="text-right space-y-0.5">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                نرخ برد (Win Rate)
              </p>
              <p className="text-base sm:text-lg font-bold text-emerald-600 dark:text-emerald-400">
                <span className="inline-block font-mono tabular-nums" dir="ltr">
                  {filteredSummary.winRate.toFixed(1)}%
                </span>
              </p>
            </div>

            <div className="text-right space-y-0.5">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                ضریب سود (PF)
              </p>
              <p className="text-base sm:text-lg font-bold text-slate-950 dark:text-white">
                <span className="inline-block font-mono tabular-nums" dir="ltr">
                  {filteredSummary.profitFactor.toFixed(2)}
                </span>
              </p>
            </div>

            <div className="text-right space-y-0.5">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                امید ریاضی (Avg R)
              </p>
              <p
                className={`text-base sm:text-lg font-bold ${
                  filteredSummary.avgR >= 0
                    ? 'text-cyan-600 dark:text-cyan-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                <span className="inline-block font-mono tabular-nums" dir="ltr">
                  {filteredSummary.avgR >= 0 ? '+' : ''}
                  {filteredSummary.avgR.toFixed(3)}R
                </span>
              </p>
            </div>

            <div className="text-right space-y-0.5 col-span-2 sm:col-span-1">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                مجموع خالص (Net R)
              </p>
              <p
                className={`text-base sm:text-lg font-bold ${
                  filteredSummary.netR >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                <span className="inline-block font-mono tabular-nums" dir="ltr">
                  {filteredSummary.netR >= 0 ? '+' : ''}
                  {filteredSummary.netR.toFixed(1)}R
                </span>
              </p>
            </div>
          </div>
        )}

        {/* Interactive Filter Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Color Mode & Period Filters */}
          <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2.5">
            {/* Color Mode Segmented Control */}
            <div
              role="group"
              aria-label="حالت رنگ‌بندی"
              className="flex items-center gap-1 rounded-xl bg-slate-200/75 dark:bg-slate-900 p-1"
            >
              <button
                type="button"
                onClick={() => setColorMode('cluster')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  colorMode === 'cluster'
                    ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100'
                }`}
              >
                ۴ خوشه (C0–C3)
              </button>
              <button
                type="button"
                onClick={() => setColorMode('outcome')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  colorMode === 'outcome'
                    ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100'
                }`}
              >
                برد / باخت (Win/Loss)
              </button>
            </div>

            {/* Period Filter Segmented Control */}
            <div
              role="group"
              aria-label="فیلتر دوره"
              className="flex items-center gap-1 rounded-xl bg-slate-200/75 dark:bg-slate-900 p-1"
            >
              {[
                { id: 'all', label: 'همه (1,828)' },
                { id: 'oos', label: 'آزمون OOS (800)' },
                { id: 'train', label: 'آموزش Train (1,028)' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPeriod(opt.id as ScatterPeriodFilter)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    period === opt.id
                      ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Cluster Toggles & Chart Dropdown */}
          <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="فیلتر خوشه‌ها"
              className="flex items-center gap-1 rounded-xl bg-slate-200/75 dark:bg-slate-900 p-1"
            >
              {[0, 1, 2, 3].map((cIdx) => {
                const active = visibleClusters[cIdx];
                return (
                  <button
                    key={cIdx}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleCluster(cIdx)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-mono font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                        : 'text-slate-400 dark:text-slate-600 line-through'
                    }`}
                    dir="ltr"
                  >
                    <span
                      className="inline-block h-2 w-2 rounded-[2px]"
                      style={{
                        backgroundColor: CLUSTER_COLORS_CSS[cIdx],
                        opacity: active ? 1 : 0.35,
                      }}
                      aria-hidden="true"
                    />
                    C{cIdx}
                  </button>
                );
              })}
            </div>

            <select
              aria-label="انتخاب چارت موتور ۱"
              value={chartIdx === 'all' ? 'all' : String(chartIdx)}
              onChange={(e) => {
                const v = e.target.value;
                setChartIdx(v === 'all' ? 'all' : Number(v));
              }}
              className="h-9 max-w-full rounded-xl border border-slate-300/90 dark:border-slate-700/90 bg-white dark:bg-slate-900 px-3 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:border-cyan-500 cursor-pointer"
            >
              <option value="all">همه ۱۰ چارت موتور ۱</option>
              {(webData?.charts ?? []).map((chartName, idx) => (
                <option key={chartName} value={idx}>
                  {chartName}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Loading / Error / Scatter Viewport */}
        {loading && (
          <div className="h-[430px] sm:h-[510px] w-full rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shimmer-bar flex items-center justify-center">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
              در حال دریافت ۱٬۸۲۸ معاملهٔ واقعی از web_data.json…
            </p>
          </div>
        )}

        {!loading && error && (
          <div className="h-[360px] w-full rounded-2xl border border-rose-300/80 dark:border-rose-900/80 bg-rose-50/60 dark:bg-rose-950/20 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="text-sm text-rose-800 dark:text-rose-200">
              خطا در بارگذاری داده‌های خوشه‌بندی: {error}
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 transition-colors cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>تلاش مجدد</span>
            </button>
          </div>
        )}

        {!loading && !error && webData && viewMode === '2d' && (
          <Chart1Scatter2D webData={webData} filters={filters} />
        )}

        {!loading && !error && builder && viewMode === '3d' && (
          <ThreeChartViewport
            sceneKey={`scatter-${webData?.trades.length ?? 0}`}
            builder={builder}
            theme={theme}
            cameraPosition={[8.6, 5.8, 9.6]}
            cameraTarget={[0, 0.55, 0]}
            fov={42}
            minDistance={4.5}
            maxDistance={26}
            autoRotateDefault={false}
            ariaLabel="نمودار سه‌بعدی ابر نقطه‌ای ۱٬۸۲۸ معامله موتور ۱"
            className="h-[420px] sm:h-[500px] lg:h-[530px]"
            tooltip={
              hoveredTrade
                ? {
                    screenX: hoveredTrade.screenX,
                    screenY: hoveredTrade.screenY,
                    content: (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-1.5">
                          <span className="font-mono font-bold text-slate-950 dark:text-white" dir="ltr">
                            {hoveredTrade.chartName}
                          </span>
                          <span
                            className="font-mono font-semibold"
                            style={{ color: CLUSTER_COLORS_CSS[hoveredTrade.cluster] }}
                            dir="ltr"
                          >
                            C{hoveredTrade.cluster}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                          <span className="text-slate-500 dark:text-slate-400">دوره:</span>
                          <span className="font-medium text-left">
                            {hoveredTrade.isOos ? 'آزمون OOS' : 'آموزش Train'}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">نتیجه (PnL):</span>
                          <span
                            className={`font-mono font-semibold text-left tabular-nums ${
                              hoveredTrade.netR >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                            dir="ltr"
                          >
                            {hoveredTrade.netR >= 0 ? '+' : ''}
                            {hoveredTrade.netR.toFixed(2)}R ({hoveredTrade.isWin ? 'برد' : 'باخت'})
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">مختصات PCA:</span>
                          <span className="font-mono text-left tabular-nums text-slate-700 dark:text-slate-300" dir="ltr">
                            {hoveredTrade.pc1.toFixed(2)}, {hoveredTrade.pc2.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    ),
                  }
                : null
            }
          />
        )}

        {/* Axis Explanation Footnote */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            {viewMode === '3d' ? (
              <>
                محورهای فضا: <span className="font-mono" dir="ltr">X = PC1</span> ·{' '}
                <span className="font-mono" dir="ltr">Y = PnL (R)</span> (معاملات برنده بالای صفحهٔ شیشه‌ای صفر، بازنده‌ها زیر آن) ·{' '}
                <span className="font-mono" dir="ltr">Z = PC2</span>
              </>
            ) : (
              <>
                تصویر دوبعدی مؤلفه‌های اصلی: <span className="font-mono" dir="ltr">X = PC1</span> ·{' '}
                <span className="font-mono" dir="ltr">Y = PC2</span> با نشانگر مراکز خوشه‌ها (km4_centroids)
              </>
            )}
          </span>
          <span>
            {viewMode === '3d'
              ? 'مکعب‌های بلوری نشانگر معاملات و هرم‌های تیتانیومی دقیقاً بر مراکز خوشه‌ها (km4_centroids) نشسته‌اند'
              : 'برای بررسی دقیق هر معامله، نشانگر را روی نقاط حرکت دهید'}
          </span>
        </div>
      </div>
    </section>
  );
}
