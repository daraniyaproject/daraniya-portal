import { useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  AUTHOR_SIGNATURE,
  BRAND_SIGNATURE,
  LUXURY_PALETTE,
  VERIFIED_WINDOWS_HEADLINE,
} from '../data/volumes';
import type { DaraniyaDatasets } from '../data/types';

interface LiveDataRosterSheetProps {
  data: DaraniyaDatasets | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

const ENGINE_ACCENT: Record<string, string> = {
  engine1: LUXURY_PALETTE.iceCyan,
  engine2: LUXURY_PALETTE.emeraldJade,
  engine3: LUXURY_PALETTE.champagneGold,
  engine4: LUXURY_PALETTE.amethyst,
};

const ENGINE_LABELS: Record<string, string> = {
  engine1: 'E1 · Wave Rider',
  engine2: 'E2 · Mean Reversion',
  engine3: 'E3 · Co-Movement',
  engine4: 'E4 · Crypto Momentum',
};

const WINDOW_KEYS = [
  '3M_Oct_Dec_2026',
  '6M_Jul_Dec_2026',
  '1Y_2026',
  '2Y_Common_2025_2026',
] as const;

export function LiveDataRosterSheet({
  data,
  loading,
  error,
  onRetry,
}: LiveDataRosterSheetProps) {
  const [engineFilter, setEngineFilter] = useState<string>('all');

  const charts = data?.manifest.live_charts_23 ?? [];

  const countsByEngine = useMemo(() => {
    const counts: Record<string, number> = {
      all: charts.length,
      engine1: 0,
      engine2: 0,
      engine3: 0,
      engine4: 0,
    };
    for (const c of charts) {
      if (c.engine in counts) counts[c.engine]++;
    }
    return counts;
  }, [charts]);

  const filterTabs = useMemo(
    () => [
      { id: 'all', label: `همه ${countsByEngine.all || 23} چارت` },
      { id: 'engine1', label: `E1 (${countsByEngine.engine1 || 10})` },
      { id: 'engine2', label: `E2 (${countsByEngine.engine2 || 4})` },
      { id: 'engine3', label: `E3 (${countsByEngine.engine3 || 4})` },
      { id: 'engine4', label: `E4 (${countsByEngine.engine4 || 5})` },
    ],
    [countsByEngine],
  );

  const filteredCharts = useMemo(() => {
    if (engineFilter === 'all') return charts;
    return charts.filter((c) => c.engine === engineFilter);
  }, [charts, engineFilter]);

  const hydratedWindows = useMemo(() => {
    return VERIFIED_WINDOWS_HEADLINE.map((fallback, idx) => {
      const liveStats =
        data?.vol3.windows?.[WINDOW_KEYS[idx]]?.engines?.['PORTFOLIO_4E_23ch'];
      if (!liveStats) return fallback;
      const retDd =
        liveStats.max_dd_pct > 0
          ? (liveStats.net_return_pct / liveStats.max_dd_pct).toFixed(2)
          : fallback.retDd;
      return {
        ...fallback,
        returnPct: `+${liveStats.net_return_pct.toFixed(2)}%`,
        pf: liveStats.profit_factor.toFixed(2),
        maxDd: `${liveStats.max_dd_pct.toFixed(2)}%`,
        retDd,
      };
    });
  }, [data]);

  return (
    <section
      id="charts-23"
      className="relative z-[80] sticky-sheet min-h-[100dvh] w-full rounded-t-[2rem] border-t border-slate-300/80 dark:border-slate-700/60 bg-[#f5f7fb] dark:bg-[#070B14] pt-20 pb-14"
    >
      <div className="mx-auto w-full max-w-[1380px] px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header & Interactive Engine Filter Tabs */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200/85 dark:border-slate-800/85 pb-5">
          <div className="space-y-1.5 text-right">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-900 dark:text-[#D4AF37]">
                فصل پایانی · فهرست زندهٔ ۲۳ چارت
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-block font-mono tabular-nums" dir="ltr">
                manifest.json · live_charts_23
              </span>
            </div>
            <h2 className="text-[clamp(1.5rem,2.5vw,2.2rem)] font-extrabold text-slate-950 dark:text-white [text-wrap:balance]">
              فهرست زندهٔ ۲۳ چارت و بازه‌های{'\u00A0'}حسابرسی‌شده
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="فیلتر موتورها"
            className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/75 dark:bg-slate-900/90 border border-slate-300/60 dark:border-slate-800 p-1"
          >
            {filterTabs.map((opt) => {
              const active = engineFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setEngineFilter(opt.id)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#11192B] text-slate-950 dark:text-[#D4AF37] shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Verified 4-Window Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {hydratedWindows.map((win) => (
            <div
              key={win.key}
              className="rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0B111E] p-4 space-y-2 text-right"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {win.labelFa}
                </span>
                <span className="inline-block font-mono tabular-nums text-sky-600 dark:text-[#38BDF8]" dir="ltr">
                  Ret/DD {win.retDd}
                </span>
              </div>
              <p className="text-2xl font-semibold text-emerald-600 dark:text-[#10B981] text-right">
                <span className="inline-block font-mono tabular-nums" dir="ltr">
                  {win.returnPct}
                </span>
              </p>
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                <span className="inline-block font-mono tabular-nums text-slate-900 dark:text-[#D4AF37]" dir="ltr">
                  PF {win.pf}
                </span>
                <span className="inline-block font-mono tabular-nums" dir="ltr">
                  MaxDD {win.maxDd}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Live 23 Charts Table (Right-Aligned Persian RTL) */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0B111E]">
          {loading && (
            <div className="p-6 space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-9 w-full rounded-lg shimmer-bar" />
              ))}
            </div>
          )}

          {!loading && error && (
            <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
              <p className="text-sm text-rose-700 dark:text-rose-300">
                امکان بارگذاری فهرست ۲۳ چارت از GitHub Pages فراهم نشد ({error}).
              </p>
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-950 dark:bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-white dark:text-[#070B14] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>تلاش مجدد برای دریافت زنده</span>
              </button>
            </div>
          )}

          {!loading && !error && filteredCharts.length > 0 && (
            <div className="relative w-full max-w-full min-w-0 overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/85 dark:border-slate-800/85 text-xs text-slate-500 dark:text-slate-400">
                    <th className="py-3.5 px-4 font-semibold text-right">#</th>
                    <th className="py-3.5 px-4 font-semibold text-right">نماد و تایم‌فریم</th>
                    <th className="py-3.5 px-4 font-semibold text-right">موتور</th>
                    <th className="py-3.5 px-4 font-semibold text-right">نسخه</th>
                    <th className="py-3.5 px-4 font-semibold text-right">ریسک هر معامله</th>
                    <th className="py-3.5 px-4 font-semibold text-right">معاملات ثبت‌شده</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/65 dark:divide-slate-800/65 text-sm">
                  {filteredCharts.map((entry, idx) => (
                    <tr
                      key={`${entry.engine}-${entry.chart}`}
                      className="hover:bg-slate-50/90 dark:hover:bg-slate-900/60 transition-colors"
                    >
                      <td className="py-3 px-4 text-xs text-slate-400 dark:text-slate-500 text-right">
                        <span className="inline-block font-mono tabular-nums" dir="ltr">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-950 dark:text-white text-right">
                        <span className="inline-block font-mono tabular-nums" dir="ltr">
                          {entry.chart}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300 text-right">
                        <span className="inline-flex items-center gap-2 font-mono" dir="ltr">
                          <span
                            className="inline-block h-2 w-2 rounded-[2px] shrink-0"
                            style={{
                              backgroundColor:
                                ENGINE_ACCENT[entry.engine] ?? LUXURY_PALETTE.iceCyan,
                            }}
                            aria-hidden="true"
                          />
                          {ENGINE_LABELS[entry.engine] ?? entry.engine}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 text-right">
                        <span className="inline-block font-mono tabular-nums" dir="ltr">
                          {entry.version}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-800 dark:text-slate-200 text-right">
                        <span className="inline-block font-mono tabular-nums" dir="ltr">
                          {typeof entry.risk_pct === 'number'
                            ? `${entry.risk_pct.toFixed(2)}%`
                            : '—'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-800 dark:text-slate-200 text-right">
                        <span className="inline-block font-mono tabular-nums" dir="ltr">
                          {typeof entry.trades === 'number'
                            ? entry.trades.toLocaleString('en-US')
                            : typeof entry.series_trades === 'number'
                              ? `${entry.series_trades.toLocaleString('en-US')} (${entry.series ?? 'Series'})`
                              : '—'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Live 4-Dataset Verification Strip */}
        {data && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 border-t border-slate-200/80 dark:border-slate-800/80 pt-6 text-xs text-slate-600 dark:text-slate-400">
            <div className="text-right">
              <p className="font-semibold text-slate-900 dark:text-slate-100 text-right">
                <span className="inline-block font-mono" dir="ltr">
                  manifest.json
                </span>
              </p>
              <p className="mt-0.5 tabular-nums text-right">
                {data.manifest.live_charts_23.length} چارت زنده · مبنای{' '}
                <span className="inline-block font-mono" dir="ltr">
                  ${data.manifest.portfolio_version.base_capital_usd.toLocaleString('en-US')}
                </span>
              </p>
            </div>
            <div className="text-right">
              <p className="font-semibold text-slate-900 dark:text-slate-100 text-right">
                <span className="inline-block font-mono" dir="ltr">
                  vol3_charts_data.json
                </span>
              </p>
              <p className="mt-0.5 tabular-nums text-right">
                {Object.keys(data.vol3.windows).length} بازهٔ حسابرسی‌شده · سری ماهانه ۲۰۲۵–۲۰۲۶
              </p>
            </div>
            <div className="text-right">
              <p className="font-semibold text-slate-900 dark:text-slate-100 text-right">
                <span className="inline-block font-mono" dir="ltr">
                  results.json
                </span>
              </p>
              <p className="mt-0.5 tabular-nums text-right">
                {data.results.meta.total_trades.toLocaleString('en-US')} معامله ·{' '}
                {data.results.meta.cluster_features.length} ویژگی خوشه‌بندی
              </p>
            </div>
            <div className="text-right">
              <p className="font-semibold text-slate-900 dark:text-slate-100 text-right">
                <span className="inline-block font-mono" dir="ltr">
                  web_data.json
                </span>
              </p>
              <p className="mt-0.5 tabular-nums text-right">
                {data.webData.trades.length.toLocaleString('en-US')} معاملهٔ واقعی در فضای PCA
              </p>
            </div>
          </div>
        )}

        {/* Refined Luxury Editorial Footer */}
        <footer className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-200/85 dark:border-slate-800/85 pt-7 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-signature text-sm font-bold text-slate-950 dark:text-[#D4AF37]">
              {BRAND_SIGNATURE}
            </span>
            <span aria-hidden="true">·</span>
            <span>پورتال مستندات حسابرسی‌شده و تحلیل کمی چهار موتور</span>
          </div>
          <div className="flex items-center gap-2">
            <span>طراحی، معماری و پژوهش:</span>
            <span className="font-signature text-sm font-semibold text-slate-900 dark:text-slate-100">
              {AUTHOR_SIGNATURE}
            </span>
          </div>
        </footer>
      </div>
    </section>
  );
}
