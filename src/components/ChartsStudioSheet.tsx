import { glueTail } from '../reader/glue';
import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { DaraniyaDatasets, ThemeMode } from '../data/types';
import { SERIES_DEFS } from '../three/charts/chartUtils';
import {
  Chart2MonthlyReturns2D,
  type Monthly2DMode,
} from './charts2d/Chart2MonthlyReturns2D';
import {
  Chart3WindowComparison2D,
  type ComparisonMetricKey,
} from './charts2d/Chart3WindowComparison2D';
import { Chart4EquityDrawdown2D } from './charts2d/Chart4EquityDrawdown2D';

interface ChartsStudioSheetProps {
  theme: ThemeMode;
  data: DaraniyaDatasets | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

type ActiveStudioTab = 'chart2' | 'chart3' | 'chart4';

const STUDIO_TABS: { id: ActiveStudioTab; label: string; subtitle: string }[] = [
  {
    id: 'chart2',
    label: 'نمودار ۲ · بازدهی ۲۴ ماهه',
    subtitle:
      'نمودار میله‌ای با خط مبنای صفر (سبد ترکیبی) + ماتریس حرارتی ۲۴ ماههٔ ۴ موتور با درصد دقیق هر سلول',
  },
  {
    id: 'chart3',
    label: 'نمودار ۳ · مقایسهٔ بازه‌ها و موتورها',
    subtitle:
      'نمودار میله‌ای گروهی 3M، 6M، 1Y 2026 و 2Y روی سبد و موتورهای E1 تا E4 با چاپ مقادیر دقیق روی ستون‌ها',
  },
  {
    id: 'chart4',
    label: 'نمودار ۴ · منحنی سرمایه و افت زیرآب',
    subtitle:
      'دو پنل همگام‌سازی‌شده (رشد تجمعی سرمایه در بالا + افت زیرآب Drawdown در پایین) با کراس‌هِیر مشترک',
  },
];

const METRIC_OPTIONS: { id: ComparisonMetricKey; label: string }[] = [
  { id: 'net_return_pct', label: 'بازدهی ساده (%)' },
  { id: 'profit_factor', label: 'ضریب سود (PF)' },
  { id: 'max_dd_pct', label: 'بیشینه افت (%)' },
  { id: 'ret_dd', label: 'نسبت Ret/DD' },
];

export function ChartsStudioSheet({
  data,
  loading,
  error,
  onRetry,
}: ChartsStudioSheetProps) {
  const [activeTab, setActiveTab] = useState<ActiveStudioTab>('chart2');
  const [monthlyMode, setMonthlyMode] = useState<Monthly2DMode>('bars');
  const [compMetric, setCompMetric] =
    useState<ComparisonMetricKey>('net_return_pct');
  const [equitySeries, setEquitySeries] = useState<string>(SERIES_DEFS[0].key);

  const vol3 = data?.vol3 ?? null;
  const portfolioMonthly = vol3?.monthly_2025_2026?.[SERIES_DEFS[0].key];
  const currentTabMeta =
    STUDIO_TABS.find((t) => t.id === activeTab) ?? STUDIO_TABS[0];

  return (
    <section
      id="charts-studio"
      className="sticky top-0 z-[70] sticky-sheet min-h-[100dvh] w-full rounded-t-[2rem] border-t border-slate-300/80 dark:border-slate-700/60 bg-[#f1f5fb] dark:bg-[#0A0F1C] pt-20 pb-10 flex flex-col justify-center"
    >
      <div className="mx-auto w-full max-w-[1380px] px-4 sm:px-6 lg:px-8 space-y-5">
        {/* Header & Primary Chart Switcher */}
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800/80 pb-4">
          <div className="space-y-1.5 text-right">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-900 dark:text-[#D4AF37]">
                استودیوی نمودارهای تحلیلی دوبعدی (دقت سازمانی)
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums" dir="ltr">
                vol3_charts_data.json · stage40.3 · Base $2,000
              </span>
            </div>
            <h2 className="text-[clamp(1.45rem,2.4vw,2.1rem)] font-extrabold text-slate-950 dark:text-white [text-wrap:balance]">
              {glueTail(currentTabMeta.label)}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {currentTabMeta.subtitle}
            </p>
          </div>

          {/* 3-Tab Studio Switcher */}
          <div
            role="tablist"
            aria-label="انتخاب نمودار کمی"
            className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/80 dark:bg-slate-900/90 border border-slate-300/60 dark:border-slate-800 p-1"
          >
            {STUDIO_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#11192B] text-slate-950 dark:text-[#D4AF37] shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Context-Specific Interactive Control Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {activeTab === 'chart2' && (
            <>
              <div
                role="group"
                aria-label="نمای بازدهی ماهانه"
                className="flex w-full sm:w-auto max-w-full min-w-0 flex-wrap items-center gap-1 rounded-xl bg-slate-200/80 dark:bg-slate-900 p-1"
              >
                <button
                  type="button"
                  onClick={() => setMonthlyMode('bars')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    monthlyMode === 'bars'
                      ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100'
                  }`}
                >
                  نمودار میله‌ای ۲۴ ماهه (سبد ترکیبی)
                </button>
                <button
                  type="button"
                  onClick={() => setMonthlyMode('heatmap')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    monthlyMode === 'heatmap'
                      ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100'
                  }`}
                >
                  ماتریس حرارتی ۴ موتور (E1–E4 × ۲۴ ماه)
                </button>
              </div>

              {portfolioMonthly && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                  <span>
                    ماه‌های مثبت:{' '}
                    <strong
                      className="inline-block font-mono text-emerald-600 dark:text-emerald-400 tabular-nums"
                      dir="ltr"
                    >
                      {portfolioMonthly.positive_months}/24
                    </strong>
                  </span>
                  <span>
                    بهترین ماه:{' '}
                    <strong
                      className="inline-block font-mono text-cyan-600 dark:text-cyan-400 tabular-nums"
                      dir="ltr"
                    >
                      {portfolioMonthly.best_month.month} (+
                      {portfolioMonthly.best_month.return_pct.toFixed(2)}%)
                    </strong>
                  </span>
                  <span>
                    بدترین ماه:{' '}
                    <strong
                      className="inline-block font-mono text-rose-600 dark:text-rose-400 tabular-nums"
                      dir="ltr"
                    >
                      {portfolioMonthly.worst_month.month} (
                      {portfolioMonthly.worst_month.return_pct.toFixed(2)}%)
                    </strong>
                  </span>
                </div>
              )}
            </>
          )}

          {activeTab === 'chart3' && (
            <>
              <div
                role="group"
                aria-label="شاخص مقایسه"
                className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/80 dark:bg-slate-900 p-1"
              >
                {METRIC_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCompMetric(opt.id)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      compMetric === opt.id
                        ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                {SERIES_DEFS.map((s) => (
                  <span
                    key={s.key}
                    className="inline-flex items-center gap-1.5 font-mono"
                    dir="ltr"
                  >
                    <span
                      className="inline-block h-2 w-2 rounded-[2px]"
                      style={{ backgroundColor: s.colorCss }}
                      aria-hidden="true"
                    />
                    {s.shortLabel}
                  </span>
                ))}
              </div>
            </>
          )}

          {activeTab === 'chart4' && (
            <>
              <div
                role="group"
                aria-label="سری منحنی سرمایه"
                className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/80 dark:bg-slate-900 p-1"
              >
                {SERIES_DEFS.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => setEquitySeries(s.key)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      equitySeries === s.key
                        ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100'
                    }`}
                  >
                    <span
                      className="inline-block h-2 w-2 rounded-[2px]"
                      style={{ backgroundColor: s.colorCss }}
                      aria-hidden="true"
                    />
                    <span className="font-mono" dir="ltr">
                      {s.shortLabel}
                    </span>
                  </button>
                ))}
              </div>

              <div className="text-xs text-slate-600 dark:text-slate-400">
                کراس‌هِیر هم‌زمان روی منحنی رشد سرمایه و نمودار افت زیرآب (Drawdown)
              </div>
            </>
          )}
        </div>

        {/* Loading / Error / 2D Quantitative Chart Body */}
        {loading && (
          <div className="h-[430px] sm:h-[480px] w-full rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shimmer-bar flex items-center justify-center">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
              در حال دریافت داده‌های کارنامه از vol3_charts_data.json…
            </p>
          </div>
        )}

        {!loading && error && (
          <div className="h-[340px] w-full rounded-2xl border border-rose-300/80 dark:border-rose-900/80 bg-rose-50/60 dark:bg-rose-950/20 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="text-sm text-rose-800 dark:text-rose-200">
              خطا در بارگذاری داده‌های نمودار کمی: {error}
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

        {!loading && !error && vol3 && (
          <>
            {activeTab === 'chart2' && (
              <Chart2MonthlyReturns2D vol3={vol3} mode={monthlyMode} />
            )}
            {activeTab === 'chart3' && (
              <Chart3WindowComparison2D vol3={vol3} metric={compMetric} />
            )}
            {activeTab === 'chart4' && (
              <Chart4EquityDrawdown2D vol3={vol3} seriesKey={equitySeries} />
            )}
          </>
        )}
      </div>
    </section>
  );
}
