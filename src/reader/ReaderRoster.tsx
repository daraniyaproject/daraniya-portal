import { useMemo, useState, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import type { DaraniyaDatasets, ThemeMode } from '../data/types';
import { VERIFIED_WINDOWS_HEADLINE } from '../data/volumes';
import { buildRosterRows, RosterBubblePanel } from '../components/RosterBubblePanel';

export interface ReaderRosterData {
  data: DaraniyaDatasets | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  theme: ThemeMode;
}

const WINDOW_KEYS = ['3M_Oct_Dec_2026', '6M_Jul_Dec_2026', '1Y_2026', '2Y_Common_2025_2026'] as const;

/** The four verified portfolio windows, formerly the cards above the 23-chart roster. */
export function WindowCards({ data }: { data: DaraniyaDatasets | null }) {
  const windows = VERIFIED_WINDOWS_HEADLINE.map((fallback, idx) => {
    const live = data?.vol3.windows?.[WINDOW_KEYS[idx]]?.engines?.['PORTFOLIO_4E_23ch'];
    if (!live) return fallback;
    const retDd = live.max_dd_pct > 0 ? (live.net_return_pct / live.max_dd_pct).toFixed(2) : fallback.retDd;
    return {
      ...fallback,
      returnPct: '+' + live.net_return_pct.toFixed(2) + '%',
      pf: live.profit_factor.toFixed(2),
      maxDd: live.max_dd_pct.toFixed(2) + '%',
      retDd,
    };
  });
  return (
    <div id="vol3-four-windows" className="rc-windows" data-window-cards="true">
      {windows.map((win) => (
        <div key={win.key} className="rc rc-window">
          <div className="rc-window-top">
            <span>{win.labelFa}</span>
            <bdi dir="ltr" className="rc-num">Ret/DD {win.retDd}</bdi>
          </div>
          <bdi dir="ltr" className="rc-num rc-window-ret">{win.returnPct}</bdi>
          <div className="rc-window-bot">
            <bdi dir="ltr" className="rc-num">PF {win.pf}</bdi>
            <bdi dir="ltr" className="rc-num">MaxDD {win.maxDd}</bdi>
          </div>
        </div>
      ))}
    </div>
  );
}

/** 3D roster of the 23 live charts, moved from its own page section into Volume 3. */
export function ReaderRoster({ src, barView }: { src: ReaderRosterData; barView: ReactNode }) {
  const { data, loading, error, onRetry, theme } = src;
  const [engineFilter, setEngineFilter] = useState('all');
  const [mode, setMode] = useState<'roster' | 'bars'>('roster');
  const charts = data?.manifest.live_charts_23 ?? [];
  const rosterRows = useMemo(() => buildRosterRows(charts), [charts]);
  const count = (e: string) => charts.filter((c) => c.engine === e).length;
  const tabs = [
    { id: 'all', label: 'همه ' + (charts.length || 23) + ' چارت' },
    { id: 'engine1', label: 'E1 (' + (count('engine1') || 10) + ')' },
    { id: 'engine2', label: 'E2 (' + (count('engine2') || 4) + ')' },
    { id: 'engine3', label: 'E3 (' + (count('engine3') || 4) + ')' },
    { id: 'engine4', label: 'E4 (' + (count('engine4') || 5) + ')' },
  ];
  return (
    <div id="charts-23" className="rc-roster" data-reader-roster="true">
      <div className="rc rc-chart rc-roster-head">
        <figcaption className="rc-head">
          <span className="rc-kind">فهرست زندهٔ ۲۳ چارت</span>
          <strong>نمودار سه‌بعدی کارنامهٔ ۲۳ چارت زنده</strong>
        </figcaption>
        <div className="rc-chips" role="tablist" aria-label="نمای کارنامهٔ چارت‌ها">
          <button type="button" role="tab" aria-selected={mode === 'roster'} onClick={() => setMode('roster')}>نمودار سه‌بعدی و جدول فهرست</button>
          <button type="button" role="tab" aria-selected={mode === 'bars'} onClick={() => setMode('bars')}>نمودار میله‌ای چارت‌ها</button>
        </div>
        {mode === 'roster' && (
          <>
            <div className="rc-chips" role="tablist" aria-label="فیلتر موتورها">
              {tabs.map((t) => (
                <button key={t.id} type="button" role="tab" aria-selected={engineFilter === t.id} onClick={() => setEngineFilter(t.id)}>{t.label}</button>
              ))}
            </div>
            {loading && <div className="h-40 w-full rounded-xl shimmer-bar" />}
            {!loading && error && (
              <div className="flex flex-col items-center gap-3 p-6 text-center text-sm">
                <p>امکان بارگذاری فهرست ۲۳ چارت فراهم نشد ({error}).</p>
                <button type="button" onClick={onRetry} className="inline-flex items-center gap-2 rounded-xl bg-slate-950 dark:bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-white dark:text-[#070B14] cursor-pointer">
                  <RefreshCw className="h-3.5 w-3.5" /><span>تلاش مجدد</span>
                </button>
              </div>
            )}
            {!loading && !error && rosterRows.length > 0 && (
              <RosterBubblePanel rows={rosterRows} engineFilter={engineFilter} theme={theme} fullHistory={data?.vol3.full_history} />
            )}
            {data && (
              <p className="rc-hint" data-roster-source="true">
                منبع داده‌ها: فهرست چارت‌های زنده ({data.manifest.live_charts_23.length} چارت، سرمایهٔ پایه{' '}
                <bdi dir="ltr" className="md-num">${data.manifest.portfolio_version.base_capital_usd.toLocaleString('en-US')}</bdi>) و کارنامهٔ عملکرد جلد ۳ ᗪᗩᖇᗩᑎᎥƳᗩ.
              </p>
            )}
          </>
        )}
      </div>
      {mode === 'bars' && barView}
    </div>
  );
}
