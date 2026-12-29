import type { ReactNode } from 'react';
import { BookOpen, Box } from 'lucide-react';
import { scrollToChapter } from '../hooks/scrollToChapter';
import type { DaraniyaDatasets, VolumeId, VolumeMetadata } from '../data/types';
import { glueTail } from '../reader/glue';
import { LuxuryArtworkStage } from './LuxuryArtworkStage';

interface VolumeSheetProps {
  volume: VolumeMetadata;
  artworkUrl: string;
  artworkAccentHex: string;
  visualHeaderNote: string;
  secondaryVisual?: ReactNode;
  zIndexClass: string;
  surfaceClass: string;
  data: DaraniyaDatasets | null;
  reverseColumns?: boolean;
  onReadFullVolume: (volumeId: VolumeId) => void;
}

export function VolumeSheet({
  volume,
  artworkUrl,
  artworkAccentHex,
  visualHeaderNote,
  secondaryVisual,
  zIndexClass,
  surfaceClass,
  data,
  reverseColumns = false,
  onReadFullVolume,
}: VolumeSheetProps) {
  // Hydrate live values when datasets arrive from GitHub Pages
  const hydratedHighlights = volume.highlights.map((item, idx) => {
    if (!data) return item;
    if (volume.id === 'vol1' && idx === 0) {
      return {
        ...item,
        value: String(data.manifest.portfolio_version.live_charts),
      };
    }
    if (volume.id === 'vol1' && idx === 1) {
      return {
        ...item,
        value: `$${data.manifest.portfolio_version.base_capital_usd.toLocaleString('en-US')}`,
      };
    }
    if (volume.id === 'vol2' && idx === 1) {
      return {
        ...item,
        value: String(data.results.meta.cluster_features.length),
      };
    }
    if (volume.id === 'vol3') {
      const twoYearStats =
        data.vol3.windows['2Y_Common_2025_2026']?.engines?.['PORTFOLIO_4E_23ch'];
      if (twoYearStats) {
        if (idx === 0) {
          return {
            ...item,
            value: `+${twoYearStats.net_return_pct.toFixed(2)}%`,
          };
        }
        if (idx === 1) {
          const retDd =
            twoYearStats.max_dd_pct > 0
              ? twoYearStats.net_return_pct / twoYearStats.max_dd_pct
              : 0;
          return {
            ...item,
            value: twoYearStats.profit_factor.toFixed(2),
            sublabel: `نسبت بازدهی به افت ${retDd.toFixed(2)}`,
          };
        }
        if (idx === 2) {
          return {
            ...item,
            value: `${twoYearStats.max_dd_pct.toFixed(2)}%`,
          };
        }
      }
    }
    if (volume.id === 'vol4' && idx === 0) {
      return {
        ...item,
        value: data.results.meta.total_trades.toLocaleString('en-US'),
        sublabel: `${data.results.meta.train.N.toLocaleString('fa-IR')} آموزش + ${data.results.meta.oos.N.toLocaleString('fa-IR')} آزمون OOS`,
      };
    }
    if (volume.id === 'vol4' && idx === 1) {
      // Strongest winner/loser centroid pair of the audited study.
      const cos = data.results.analysis1_unsupervised.separate_winners_vs_losers?.centroid_max_cosine_sim;
      if (cos?.length) return { ...item, value: Math.max(...cos).toFixed(3) };
    }
    return item;
  });

  return (
    <section
      id={volume.id}
      className={`sticky top-0 ${zIndexClass} sticky-sheet min-h-[100dvh] w-full rounded-t-[2rem] border-t border-slate-300/80 dark:border-slate-700/60 ${surfaceClass} pt-20 pb-10 flex flex-col justify-center`}
    >
      <div className="mx-auto w-full max-w-[1380px] px-4 sm:px-6 lg:px-8">
        {/* Quiet Unboxed Top Metadata Strip */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800/80 pb-3.5">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
            <span className="font-bold text-slate-950 dark:text-[#D4AF37]">
              {volume.numberFa}
            </span>
            <span aria-hidden="true">·</span>
            <span>{volume.dateLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{visualHeaderNote}</span>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {volume.subtitle}
          </span>
        </div>

        {/* 12-Column Balanced Sheet Composition */}
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6 lg:gap-8">
          {/* Editorial Column */}
          <div
            className={`lg:col-span-5 flex flex-col justify-between gap-5 ${
              reverseColumns ? 'lg:order-2' : 'lg:order-1'
            }`}
          >
            <div className="space-y-3 text-right">
              <h2 className="text-[clamp(1.6rem,2.7vw,2.45rem)] font-extrabold leading-tight text-slate-950 dark:text-white [text-wrap:balance]">
                {glueTail(volume.title)}
              </h2>
              <p className="text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
                {volume.description}
              </p>
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {volume.sceneCaption}
              </p>
            </div>

            {/* 4 Key Sub-Components Legend */}
            <div className="space-y-2.5 border-y border-slate-200/80 dark:border-slate-800/80 py-4">
              {volume.sculptureLegend.map((entry) => (
                <div
                  key={entry.code}
                  className="flex items-start justify-between gap-3 text-xs sm:text-[13px]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-[3px] shrink-0"
                      style={{ backgroundColor: entry.accentHex }}
                      aria-hidden="true"
                    />
                    <span
                      className="inline-block font-mono font-semibold text-slate-900 dark:text-slate-100 shrink-0 tabular-nums"
                      dir="ltr"
                    >
                      {entry.code}
                    </span>
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {entry.label}
                    </span>
                  </div>
                  <span className="text-slate-500 dark:text-slate-400 text-left shrink-0 max-w-[48%] truncate">
                    {entry.detail}
                  </span>
                </div>
              ))}
            </div>

            {/* 3 Verified Proof Metrics — Strictly Right-Aligned in RTL */}
            <div className="grid grid-cols-3 gap-3">
              {hydratedHighlights.map((metric) => (
                <div key={metric.label} className="space-y-0.5 text-right">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 text-right">
                    {metric.label}
                  </p>
                  <p className="text-base sm:text-lg font-semibold text-slate-950 dark:text-white text-right">
                    <span
                      className="inline-block font-mono tabular-nums"
                      dir="ltr"
                    >
                      {metric.value}
                    </span>
                  </p>
                  <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400 text-right">
                    {metric.sublabel}
                  </p>
                </div>
              ))}
            </div>

            {/* Full-Volume Markdown Reader CTA */}
            <div className="pt-1 flex flex-wrap items-center justify-start gap-2.5">
              <button
                type="button"
                onClick={() => onReadFullVolume(volume.id)}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-950 dark:bg-[#D4AF37] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white dark:text-[#070B14] hover:bg-slate-800 dark:hover:bg-[#e5c352] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <BookOpen className="h-4 w-4" />
                <span>مطالعهٔ کامل جلد</span>
              </button>
              {volume.id === 'vol4' && (
                <button
                  type="button"
                  onClick={() => scrollToChapter(document.getElementById('clustering-studio'))}
                  className="inline-flex items-center gap-2 rounded-xl border border-violet-500/60 bg-violet-500/10 px-4 py-2.5 text-xs sm:text-sm font-semibold text-violet-800 dark:text-violet-200 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Box className="h-4 w-4" />
                  <span>نمودار سه‌بعدی خوشه‌بندی</span>
                </button>
              )}
            </div>
          </div>

          {/* Visual Stage Column: Full Uncropped 16:9 Studio Render (+ 2D Equity Card on Volume 3) */}
          <div
            className={`lg:col-span-7 flex flex-col justify-center gap-4 ${
              reverseColumns ? 'lg:order-1' : 'lg:order-2'
            }`}
          >
            <LuxuryArtworkStage
              src={artworkUrl}
              alt={`تصویر استودیویی ${volume.numberFa}: ${volume.title}`}
              caption={`${volume.numberFa} · ${volume.title}`}
              accentHex={artworkAccentHex}
            />
            {secondaryVisual}
          </div>
        </div>
      </div>
    </section>
  );
}
