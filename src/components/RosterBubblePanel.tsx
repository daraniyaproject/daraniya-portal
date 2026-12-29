import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Table2 } from 'lucide-react';
import type { LiveChartEntry, ThemeMode } from '../data/types';
import { CHART_SCORECARDS } from '../data/chartScorecards';
import { LUXURY_PALETTE } from '../data/volumes';
import {
  createRosterBubbleBuilder,
  ROSTER_ENGINE_HEX,
  type RosterBubble,
  type RosterBubbleController,
  type RosterBubblePick,
} from '../three/charts/rosterBubbleChart';
import { ThreeChartViewport } from './ThreeChartViewport';

export const ROSTER_ENGINE_ACCENT: Record<string, string> = {
  engine1: LUXURY_PALETTE.iceCyan,
  engine2: LUXURY_PALETTE.emeraldJade,
  engine3: LUXURY_PALETTE.champagneGold,
  engine4: LUXURY_PALETTE.amethyst,
};

export const ROSTER_ENGINE_LABELS: Record<string, string> = {
  engine1: 'E1 · Wave Rider',
  engine2: 'E2 · Mean Reversion',
  engine3: 'E3 · Co-Movement',
  engine4: 'E4 · Crypto Momentum',
};

export interface RosterRow {
  id: string;
  chart: string;
  symbol: string;
  timeframe: string;
  reference: string | null;
  engine: string;
  version: string;
  riskPct: number | null;
  trades: number | null;
  winRatePct: number | null;
  netReturnPct: number | null;
  profitFactor: number | null;
  maxDdPct: number | null;
  retDd: number | null;
  sharedSeries: boolean;
}

export function buildRosterRows(charts: LiveChartEntry[]): RosterRow[] {
  return charts.map((c) => {
    const parts = c.chart.split(' ');
    const symbol = parts[0] ?? c.chart;
    const timeframe = parts[1] ?? '';
    const vsIdx = parts.indexOf('vs');
    const reference = vsIdx >= 0 ? parts.slice(vsIdx + 1).join(' ') : null;
    const sc = CHART_SCORECARDS[c.chart];
    const trades =
      typeof c.trades === 'number'
        ? c.trades
        : typeof c.series_trades === 'number'
          ? c.series_trades
          : (sc?.trades ?? null);
    const retDd =
      sc && sc.maxDdPct > 0 ? sc.netReturnPct / sc.maxDdPct : null;
    return {
      id: `${c.engine}|${c.chart}`,
      chart: c.chart,
      symbol,
      timeframe,
      reference,
      engine: c.engine,
      version: c.version,
      riskPct: typeof c.risk_pct === 'number' ? c.risk_pct : null,
      trades,
      winRatePct: sc?.winRatePct ?? null,
      netReturnPct: sc?.netReturnPct ?? null,
      profitFactor: sc?.profitFactor ?? null,
      maxDdPct: sc?.maxDdPct ?? null,
      retDd,
      sharedSeries: Boolean(sc?.sharedSeries),
    };
  });
}

const fmtPct = (v: number | null, signed = false) =>
  v === null ? '—\u00A0' : `${signed && v > 0 ? '+' : ''}${v.toFixed(2)}%`;
const fmtNum = (v: number | null, d = 2) => (v === null ? '—' : v.toFixed(d));

function Ltr({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={`inline-block font-mono tabular-nums ${className}`} dir="ltr">
      {children}
    </span>
  );
}

function EngineTag({ engine }: { engine: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-xs" dir="ltr">
      <span
        className="inline-block h-2 w-2 rounded-[2px] shrink-0"
        style={{ backgroundColor: ROSTER_ENGINE_ACCENT[engine] ?? LUXURY_PALETTE.iceCyan }}
        aria-hidden="true"
      />
      {ROSTER_ENGINE_LABELS[engine] ?? engine}
    </span>
  );
}

function ChartName({ row }: { row: RosterRow }) {
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-1.5" dir="ltr">
      <span className="font-mono font-semibold">{row.symbol}</span>
      <span className="font-mono text-xs opacity-80">{row.timeframe}</span>
      {row.reference && (
        <span className="font-mono text-[11px] opacity-60">vs {row.reference}</span>
      )}
    </span>
  );
}

interface Props {
  rows: RosterRow[];
  engineFilter: string;
  theme: ThemeMode;
}

export function RosterBubblePanel({ rows, engineFilter, theme }: Props) {
  const [view, setView] = useState<'3d' | 'table'>('3d');
  const [pick, setPick] = useState<RosterBubblePick | null>(null);
  const ctrlRef = useRef<RosterBubbleController | null>(null);
  const filterRef = useRef(engineFilter);
  filterRef.current = engineFilter;

  const bubbles = useMemo<RosterBubble[]>(() => {
    const shared = rows.filter((r) => r.sharedSeries);
    return rows
      .filter(
        (r) =>
          r.profitFactor !== null &&
          r.maxDdPct !== null &&
          r.netReturnPct !== null &&
          r.trades !== null,
      )
      .map((r) => ({
        id: r.id,
        engine: r.engine,
        label: `${r.symbol} ${r.timeframe}`,
        profitFactor: r.profitFactor as number,
        maxDdPct: r.maxDdPct as number,
        netReturnPct: r.netReturnPct as number,
        sizeTrades: r.trades as number,
        color: ROSTER_ENGINE_HEX[r.engine] ?? 0x38bdf8,
        sharedIndex: r.sharedSeries ? shared.indexOf(r) : 0,
        sharedCount: r.sharedSeries ? shared.length : 1,
      }));
  }, [rows]);

  const builder = useMemo(
    () =>
      createRosterBubbleBuilder(
        bubbles,
        filterRef.current,
        (p) => setPick(p),
        (ctrl) => {
          ctrlRef.current = ctrl;
          ctrl.setEngineFilter(filterRef.current);
        },
      ),
    [bubbles],
  );

  useEffect(() => {
    ctrlRef.current?.setEngineFilter(engineFilter);
  }, [engineFilter]);

  const visibleRows = useMemo(
    () => (engineFilter === 'all' ? rows : rows.filter((r) => r.engine === engineFilter)),
    [rows, engineFilter],
  );

  const pickedRow = pick ? rows.find((r) => r.id === pick.id) ?? null : null;

  const tooltip =
    pick && pickedRow
      ? {
          screenX: pick.screenX,
          screenY: pick.screenY,
          content: (
            <div className="space-y-1.5 text-right" dir="rtl" data-roster-card="true">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-700/80 pb-1.5">
                <span className="font-bold text-slate-950 dark:text-white">
                  <ChartName row={pickedRow} />
                </span>
              </div>
              <div className="text-slate-600 dark:text-slate-300">
                <EngineTag engine={pickedRow.engine} />
                <span className="mx-1.5 opacity-50">·</span>
                <Ltr className="text-[11px]">{pickedRow.version}</Ltr>
              </div>
              {(
                [
                  ['ریسک هر معامله', fmtPct(pickedRow.riskPct)],
                  ['معاملات', pickedRow.trades === null ? '—' : pickedRow.trades.toLocaleString('en-US')],
                  ['نرخ برد (Win Rate)', fmtPct(pickedRow.winRatePct)],
                  ['بازده ساده (Net Return)', fmtPct(pickedRow.netReturnPct, true)],
                  ['ضریب سود (Profit Factor)', fmtNum(pickedRow.profitFactor)],
                  ['بیشترین افت (MaxDD)', fmtPct(pickedRow.maxDdPct)],
                  ['بازده به افت (Ret/DD)', fmtNum(pickedRow.retDd)],
                ] as [string, string][]
              ).map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-3">
                  <span className="whitespace-nowrap text-slate-600 dark:text-slate-400">{k}</span>
                  <Ltr className="font-semibold text-slate-900 dark:text-slate-100">{v}</Ltr>
                </div>
              ))}
              {pickedRow.sharedSeries && (
                <p className="pt-1 text-[11px] leading-relaxed text-amber-700 dark:text-[#D4AF37]">
                  کارنامهٔ مشترک سری سه‌جفتی روزانهٔ موتور ۳ (DXY-1D 3-Pair Core)
                </p>
              )}
            </div>
          ),
        }
      : null;

  return (
    <div className="space-y-3" data-roster-panel="true">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 text-right">
          {view === '3d'
            ? 'هر کره یک چارت زنده است؛ برای دیدن کارنامهٔ هر چارت روی کرهٔ آن بزنید.'
            : 'کارنامهٔ کامل هر چارت در تمام تاریخچه، با ریسک زندهٔ خودش.'}
        </p>
        <div
          role="tablist"
          aria-label="نمای فهرست چارت‌ها"
          className="flex items-center gap-1 rounded-xl bg-slate-200/75 dark:bg-slate-900/90 border border-slate-300/60 dark:border-slate-800 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={view === '3d'}
            onClick={() => setView('3d')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
              view === '3d'
                ? 'bg-white dark:bg-[#11192B] text-slate-950 dark:text-[#D4AF37] shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Box className="h-3.5 w-3.5" />
            <span>نمودار سه‌بعدی</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'table'}
            onClick={() => setView('table')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
              view === 'table'
                ? 'bg-white dark:bg-[#11192B] text-slate-950 dark:text-[#D4AF37] shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Table2 className="h-3.5 w-3.5" />
            <span>نمایش جدول</span>
          </button>
        </div>
      </div>

      {view === '3d' ? (
        <div className="space-y-3">
          <ThreeChartViewport
            sceneKey={`roster-${bubbles.length}`}
            builder={builder}
            theme={theme}
            cameraPosition={[8.6, 5.6, 9.6]}
            cameraTarget={[0, 1.6, 0]}
            fov={42}
            minDistance={5}
            maxDistance={28}
            autoRotateDefault
            autoRotateSpeed={0.45}
            ariaLabel="نمودار سه‌بعدی حبابی کارنامهٔ ۲۳ چارت زنده"
            className="roster-3d-viewport h-[440px] sm:h-[520px] lg:h-[600px]"
            onFallback2D={() => setView('table')}
            tooltip={tooltip}
          />

          {/* Legend */}
          <div
            className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-[#0B111E]/70 px-3 py-2.5 text-[11px] text-slate-700 dark:text-slate-300"
            data-roster-legend="true"
          >
            {(['engine1', 'engine2', 'engine3', 'engine4'] as const).map((e) => (
              <EngineTag key={e} engine={e} />
            ))}
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full border border-slate-400" aria-hidden="true" />
              <span className="inline-block h-3.5 w-3.5 rounded-full border border-slate-400" aria-hidden="true" />
              <span>اندازهٔ کره: تعداد معاملات</span>
            </span>
            <span>محور افقی: ضریب سود (Profit Factor)</span>
            <span>محور عمودی: بیشترین افت سرمایه (Max Drawdown)</span>
            <span>محور عمق: بازده ساده (Net Return)</span>
            {rows.some((r) => r.sharedSeries) && (
              <span className="basis-full text-slate-500 dark:text-slate-400">
                سه چارت روزانهٔ موتور ۳ یک کارنامهٔ مشترک دارند و دور نقطهٔ مشترک همان سری (حلقهٔ طلایی روی کف) کنار هم نشان داده شده‌اند.
              </span>
            )}
          </div>
        </div>
      ) : (
        <RosterTable rows={visibleRows} />
      )}
    </div>
  );
}

function RosterTable({ rows }: { rows: RosterRow[] }) {
  const metrics = (r: RosterRow): [string, string][] => [
    ['ریسک هر معامله', fmtPct(r.riskPct)],
    ['معاملات', r.trades === null ? '—' : r.trades.toLocaleString('en-US')],
    ['نرخ برد (Win Rate)', fmtPct(r.winRatePct)],
    ['بازده ساده (Net Return)', fmtPct(r.netReturnPct, true)],
    ['ضریب سود (PF)', fmtNum(r.profitFactor)],
    ['بیشترین افت (MaxDD)', fmtPct(r.maxDdPct)],
    ['بازده به افت (Ret/DD)', fmtNum(r.retDd)],
  ];

  return (
    <div
      className="overflow-hidden rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0B111E]"
      data-roster-table="true"
    >
      {/* Mobile / narrow: stacked cards, no horizontal scroll */}
      <ul className="divide-y divide-slate-200/65 dark:divide-slate-800/65 lg:hidden">
        {rows.map((r, idx) => (
          <li key={r.id} className="p-3.5 space-y-2 text-right">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-950 dark:text-white">
                <ChartName row={r} />
              </span>
              <Ltr className="text-[11px] text-slate-400">{String(idx + 1).padStart(2, '0')}</Ltr>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
              <EngineTag engine={r.engine} />
              <Ltr>{r.version}</Ltr>
              {r.sharedSeries && (
                <span className="text-[11px] text-amber-700 dark:text-[#D4AF37]">کارنامهٔ مشترک سری سه‌جفتی</span>
              )}
            </div>
            <dl className="grid grid-cols-2 gap-x-2 gap-y-1.5 text-xs">
              {metrics(r).map(([k, v]) => (
                <div key={k} className="flex flex-col items-stretch gap-0.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 px-2 py-1">
                  <dt className="whitespace-nowrap text-[10.5px] text-slate-500 dark:text-slate-400">{k}</dt>
                  <dd className="text-left">
                    <Ltr className="font-semibold text-slate-900 dark:text-slate-100">{v}</Ltr>
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>

      {/* Desktop: full table */}
      <div className="hidden lg:block">
        <table className="w-full text-right border-collapse">
          <thead>
            <tr className="border-b border-slate-200/85 dark:border-slate-800/85 text-xs text-slate-500 dark:text-slate-400">
              <th className="py-3 px-3 font-semibold text-right">#</th>
              <th className="py-3 px-3 font-semibold text-right">نماد و تایم‌فریم</th>
              <th className="py-3 px-3 font-semibold text-right">موتور</th>
              <th className="py-3 px-3 font-semibold text-right">نسخه</th>
              <th className="py-3 px-3 font-semibold text-right">ریسک هر معامله</th>
              <th className="py-3 px-3 font-semibold text-right">معاملات</th>
              <th className="py-3 px-3 font-semibold text-right">نرخ برد (Win Rate)</th>
              <th className="py-3 px-3 font-semibold text-right">بازده ساده (Net Return)</th>
              <th className="py-3 px-3 font-semibold text-right">ضریب سود (PF)</th>
              <th className="py-3 px-3 font-semibold text-right">بیشترین افت (MaxDD)</th>
              <th className="py-3 px-3 font-semibold text-right">بازده به افت (Ret/DD)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/65 dark:divide-slate-800/65 text-sm">
            {rows.map((r, idx) => (
              <tr key={r.id} className="hover:bg-slate-50/90 dark:hover:bg-slate-900/60 transition-colors">
                <td className="py-2.5 px-3 text-xs text-slate-400 text-right">
                  <Ltr>{String(idx + 1).padStart(2, '0')}</Ltr>
                </td>
                <td className="py-2.5 px-3 text-slate-950 dark:text-white text-right">
                  <ChartName row={r} />
                  {r.sharedSeries && (
                    <span className="block text-[10px] text-amber-700 dark:text-[#D4AF37]">کارنامهٔ مشترک سری سه‌جفتی</span>
                  )}
                </td>
                <td className="py-2.5 px-3 text-right"><EngineTag engine={r.engine} /></td>
                <td className="py-2.5 px-3 text-xs text-slate-600 dark:text-slate-400 text-right"><Ltr>{r.version}</Ltr></td>
                <td className="py-2.5 px-3 text-xs text-right"><Ltr>{fmtPct(r.riskPct)}</Ltr></td>
                <td className="py-2.5 px-3 text-xs text-right">
                  <Ltr>{r.trades === null ? '—' : r.trades.toLocaleString('en-US')}</Ltr>
                </td>
                <td className="py-2.5 px-3 text-xs text-right"><Ltr>{fmtPct(r.winRatePct)}</Ltr></td>
                <td className="py-2.5 px-3 text-xs text-emerald-700 dark:text-[#10B981] text-right">
                  <Ltr>{fmtPct(r.netReturnPct, true)}</Ltr>
                </td>
                <td className="py-2.5 px-3 text-xs text-right"><Ltr>{fmtNum(r.profitFactor)}</Ltr></td>
                <td className="py-2.5 px-3 text-xs text-right"><Ltr>{fmtPct(r.maxDdPct)}</Ltr></td>
                <td className="py-2.5 px-3 text-xs text-right"><Ltr>{fmtNum(r.retDd)}</Ltr></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
