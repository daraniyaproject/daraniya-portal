import { ArrowDown, RefreshCw } from 'lucide-react';
import { scrollToChapter } from '../hooks/scrollToChapter';
import {
  ARTWORK_URLS,
  AUTHOR_SIGNATURE,
  BRAND_SIGNATURE,
  ENGINE_SPECS,
  LUXURY_PALETTE,
  VERIFIED_WINDOWS_HEADLINE,
} from '../data/volumes';
import type { DaraniyaDatasets } from '../data/types';
import { LuxuryArtworkStage } from './LuxuryArtworkStage';

interface HeroSheetProps {
  data: DaraniyaDatasets | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpenRoster?: () => void;
}

export function HeroSheet({
  data,
  loading,
  error,
  onRetry,
  onOpenRoster,
}: HeroSheetProps) {
  const pv = data?.manifest.portfolio_version;
  const totalTrades = data?.results.meta.total_trades ?? 1484;
  const liveCharts = pv?.live_charts ?? 23;
  const baseCapital = pv?.base_capital_usd ?? 2000;
  // Strongest winner/loser centroid pair of the audited clustering study.
  const cosVals = data?.results.analysis1_unsupervised.separate_winners_vs_losers?.centroid_max_cosine_sim;
  const cosineFa = (cosVals?.length ? Math.max(...cosVals) : 0.955).toFixed(3).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]).replace('.', '٫');

  const twoYearLive =
    data?.vol3.windows['2Y_Common_2025_2026']?.engines?.['PORTFOLIO_4E_23ch'];
  const oneYearLive =
    data?.vol3.windows['1Y_2026']?.engines?.['PORTFOLIO_4E_23ch'];
  const threeMonthLive =
    data?.vol3.windows['3M_Oct_Dec_2026']?.engines?.['PORTFOLIO_4E_23ch'];

  const twoYearReturn = twoYearLive
    ? `+${twoYearLive.net_return_pct.toFixed(2)}%`
    : VERIFIED_WINDOWS_HEADLINE[3].returnPct;
  const oneYearReturn = oneYearLive
    ? `+${oneYearLive.net_return_pct.toFixed(2)}%`
    : VERIFIED_WINDOWS_HEADLINE[2].returnPct;
  const twoYearPf = twoYearLive
    ? twoYearLive.profit_factor.toFixed(2)
    : VERIFIED_WINDOWS_HEADLINE[3].pf;
  const threeMonthPf = threeMonthLive
    ? threeMonthLive.profit_factor.toFixed(2)
    : VERIFIED_WINDOWS_HEADLINE[0].pf;
  const twoYearMaxDd = twoYearLive
    ? `${twoYearLive.max_dd_pct.toFixed(2)}%`
    : VERIFIED_WINDOWS_HEADLINE[3].maxDd;
  const twoYearRetDd =
    twoYearLive && twoYearLive.max_dd_pct > 0
      ? (twoYearLive.net_return_pct / twoYearLive.max_dd_pct).toFixed(2)
      : VERIFIED_WINDOWS_HEADLINE[3].retDd;

  const scrollToVolumes = () => {
    scrollToChapter(document.querySelector('#vol1'));
  };

  return (
    <section
      id="hero"
      className="sticky top-0 z-10 min-h-[100dvh] w-full bg-[#f5f7fb] dark:bg-[#070B14] pt-18 pb-8 sm:pt-20 sm:pb-10 flex flex-col justify-center"
    >
      {/* Old shared links use #home; anchor it at the top of the hero */}
      <span id="home" aria-hidden="true" className="absolute top-0" />
      <div className="mx-auto w-full max-w-[1380px] px-4 sm:px-6 lg:px-8">
        {/* Main 2-Column Balanced Hero Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch gap-6 lg:gap-8">
          {/* Right Column (RTL): Editorial Architecture Intro */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-5">
            <div className="space-y-4 text-right">
              {/* Quiet unboxed metadata kicker */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-signature font-semibold text-slate-900 dark:text-[#D4AF37]">
                  {BRAND_SIGNATURE}
                </span>
                <span aria-hidden="true">·</span>
                <span>اثر {AUTHOR_SIGNATURE}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-block font-mono tabular-nums" dir="ltr">
                  {pv
                    ? `${pv.engine1} · E2 ${pv.engine2} · E3 ${pv.engine3} · E4 ${pv.engine4}`
                    : 'stage40.3 · E2 v1.3 · E3 v1.3 · E4 v1.2'}
                </span>
              </div>

              <h1 className="text-[clamp(1.85rem,3.4vw,3.1rem)] font-extrabold leading-[1.22] text-slate-950 dark:text-white [text-wrap:balance]">
                معماری چهار{'\u00A0'}موتور{'\u00A0'}زنده
              </h1>

              <p className="text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300 max-w-[54ch]">
                هستهٔ سرمایهٔ مجازی ماهانه{' '}
                <span
                  className="inline-block font-mono font-semibold text-slate-950 dark:text-[#D4AF37] tabular-nums"
                  dir="ltr"
                >
                  ${baseCapital.toLocaleString('en-US')}
                </span>{' '}
                که به‌طور هم‌زمان توسط چهار موتور مستقل روی{' '}
                <span className="inline-block font-mono font-semibold text-slate-950 dark:text-white tabular-nums">
                  {liveCharts}
                </span>{' '}
                چارت زنده مدیریت می‌شود؛ همراه با پژوهش خوشه‌بندی{' '}
                <span className="inline-block font-mono font-semibold text-slate-950 dark:text-white tabular-nums">
                  {totalTrades.toLocaleString('en-US')}
                </span>{' '}
                معاملهٔ واقعی موتور اول.
              </p>
            </div>

            {/* 4 Engine Satellite Legend */}
            <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-y border-slate-200/85 dark:border-slate-800/85 py-4">
              {ENGINE_SPECS.map((eng) => (
                <div key={eng.id} className="space-y-0.5 text-right">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <span
                      className="inline-block h-2 w-2 rounded-[2px] shrink-0"
                      style={{ backgroundColor: eng.accentHex }}
                      aria-hidden="true"
                    />
                    <span className="inline-block font-mono tabular-nums" dir="ltr">
                      {eng.id}
                    </span>
                    <span
                      className="inline-block text-slate-500 dark:text-slate-400 font-mono text-[11px]"
                      dir="ltr"
                    >
                      {eng.version}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                    {eng.nameFa.replace(/^موتور \d · /, '')} · {eng.chartsCount} چارت
                  </p>
                </div>
              ))}
            </div>

            {/* Primary Actions & Live GitHub Pages Sync State */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={scrollToVolumes}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-950 dark:bg-[#D4AF37] px-5 py-2.5 text-sm font-semibold text-white dark:text-[#070B14] hover:bg-slate-800 dark:hover:bg-[#e5c352] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>ورود به چهار جلد مستندات</span>
                  <ArrowDown className="h-4 w-4" />
                </button>

                <a
                  href="#charts-23"
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenRoster?.();
                  }}
                  className="inline-flex items-center rounded-xl border border-slate-300/90 dark:border-slate-700/90 px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:border-[#38BDF8]/80 dark:hover:border-[#D4AF37]/80 transition-colors whitespace-nowrap shrink-0"
                >
                  فهرست ۲۳ چارت زنده
                </a>
              </div>

              {loading && (
                <div className="space-y-1.5 pt-1" aria-live="polite">
                  <div className="h-2.5 w-52 rounded shimmer-bar" />
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    در حال بارگذاری زندهٔ ۴ مجموعه دادهٔ حسابرسی‌شده از GitHub Pages…
                  </p>
                </div>
              )}

              {!loading && error && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-300/80 dark:border-rose-900/80 bg-rose-50/70 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-800 dark:text-rose-200"
                >
                  <span>خطا در دریافت داده‌های زنده: {error}</span>
                  <button
                    type="button"
                    onClick={onRetry}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-500 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>تلاش مجدد</span>
                  </button>
                </div>
              )}

              {!loading && !error && data && (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  <span>داده‌های زنده همگام شد</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-block font-mono tabular-nums" dir="ltr">
                    4 JSON / {data.webData.trades.length.toLocaleString('en-US')} trades
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-block font-mono tabular-nums" dir="ltr">
                    {data.manifest.updated_at}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Left Column (RTL): Luxury Obsidian Interactive Studio Render Stage (Full 16:9 Uncropped) */}
          <div className="lg:col-span-7 flex items-center">
            <LuxuryArtworkStage
              src={ARTWORK_URLS.hero}
              alt="تصویر استودیویی هسته معماری چهار موتور زنده دارانیا"
              caption="هستهٔ معماری چهار موتور · stage40.3 · ۲۳ چارت زنده"
              accentHex={LUXURY_PALETTE.champagneGold}
              priority
            />
          </div>
        </div>

        {/* Full-Width 4-Column Verified Headline KPI Strip Below Hero Split */}
        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-slate-200/85 dark:border-slate-800/85 pt-5">
          <div className="text-right space-y-0.5">
            <p className="text-xs text-slate-500 dark:text-slate-400 text-right">
              بازدهی ۲ ساله (۲۰۲۵–۲۰۲۶)
            </p>
            <p className="mt-1 text-xl sm:text-2xl font-semibold text-emerald-600 dark:text-[#10B981] text-right">
              <span className="inline-block font-mono tabular-nums" dir="ltr">
                {twoYearReturn}
              </span>
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 text-right">
              یک‌ساله ۲۰۲۶:{' '}
              <span className="inline-block font-mono tabular-nums" dir="ltr">
                {oneYearReturn}
              </span>
            </p>
          </div>

          <div className="text-right space-y-0.5">
            <p className="text-xs text-slate-500 dark:text-slate-400 text-right">
              ضریب سود (Profit Factor)
            </p>
            <p className="mt-1 text-xl sm:text-2xl font-semibold text-slate-950 dark:text-[#D4AF37] text-right">
              <span className="inline-block font-mono tabular-nums" dir="ltr">
                PF {twoYearPf}
              </span>
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 text-right">
              سه‌ماهه اخیر:{' '}
              <span className="inline-block font-mono tabular-nums" dir="ltr">
                PF {threeMonthPf}
              </span>
            </p>
          </div>

          <div className="text-right space-y-0.5">
            <p className="text-xs text-slate-500 dark:text-slate-400 text-right">
              بیشینه افت سرمایه (MaxDD)
            </p>
            <p className="mt-1 text-xl sm:text-2xl font-semibold text-slate-950 dark:text-slate-100 text-right">
              <span className="inline-block font-mono tabular-nums" dir="ltr">
                {twoYearMaxDd}
              </span>
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 text-right">
              نسبت بازدهی به افت:{' '}
              <span className="inline-block font-mono tabular-nums" dir="ltr">
                {twoYearRetDd}
              </span>
            </p>
          </div>

          <div className="text-right space-y-0.5">
            <p className="text-xs text-slate-500 dark:text-slate-400 text-right">
              خوشه‌بندی موتور ۱
            </p>
            <p className="mt-1 text-xl sm:text-2xl font-semibold text-sky-600 dark:text-[#38BDF8] text-right">
              <span className="inline-block font-mono tabular-nums" dir="ltr">
                {totalTrades.toLocaleString('en-US')} Trades
              </span>
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 text-right">
              شباهت کسینوسی {cosineFa} · صفر خوشهٔ سمی
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
