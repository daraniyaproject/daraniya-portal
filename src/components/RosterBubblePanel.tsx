import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Table2 } from 'lucide-react';
import type { LiveChartEntry, ThemeMode } from '../data/types';
import { CHART_SCORECARDS } from '../data/chartScorecards';
import { LUXURY_PALETTE } from '../data/volumes';
import {
  createRosterBubbleBuilder,
  ROSTER_ENGINE_HEX,
  ROSTER_PORTFOLIO_HEX,
  type RosterBubble,
  type RosterBubbleController,
  type RosterBubblePick,
  type RosterVisibility,
} from '../three/charts/rosterBubbleChart';
import {
  AGGREGATE_SOURCE,
  ENGINE_AGGREGATES,
  PORTFOLIO_AGGREGATE,
  hydrateAggregate,
  type AggregateScorecard,
} from '../data/aggregateScorecards';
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
  fullHistory?: Record<string, unknown>;
}

const ROSTER_FIT_POINTS: [number, number, number][] = (() => {
  const pts: [number, number, number][] = [];
  // Wide enough to include the axis titles anchored past each axis end
  // (PF title beyond 2.4, win-rate title beyond 30%, drawdown title below -25%).
  for (const x of [-7.6, 9.4]) {
    for (const y of [6.2, -7.4]) {
      for (const z of [-8.2, 5.6]) pts.push([x, y, z]);
    }
  }
  return pts;
})();

const ENGINES = ['engine1', 'engine2', 'engine3', 'engine4'] as const;
const ENGINE_SHORT: Record<string, string> = {
  engine1: 'موتور ۱',
  engine2: 'موتور ۲',
  engine3: 'موتور ۳',
  engine4: 'موتور ۴',
};

// Default view: the four engine totals with their loss markers below the floor.
const DEFAULT_VISIBILITY: RosterVisibility = {
  charts: { engine1: false, engine2: false, engine3: false, engine4: false },
  aggregates: { engine1: true, engine2: true, engine3: true, engine4: true },
  portfolio: false,
  losses: { engine1: true, engine2: true, engine3: true, engine4: true },
  portfolioLoss: false,
};

export function RosterBubblePanel({ rows, engineFilter, theme, fullHistory }: Props) {
  const [view, setView] = useState<'3d' | 'table'>('3d');
  const [pick, setPick] = useState<RosterBubblePick | null>(null);
  const ctrlRef = useRef<RosterBubbleController | null>(null);
  const [visibility, setVisibility] = useState<RosterVisibility>(DEFAULT_VISIBILITY);
  const visibilityRef = useRef(visibility);
  visibilityRef.current = visibility;

  const aggregates = useMemo<AggregateScorecard[]>(
    () => [
      ...ENGINE_AGGREGATES.map((a) => hydrateAggregate(a, fullHistory)),
      hydrateAggregate(PORTFOLIO_AGGREGATE, fullHistory),
    ],
    [fullHistory],
  );

  const bubbles = useMemo<RosterBubble[]>(() => {
    const shared = rows.filter((r) => r.sharedSeries);
    return rows
      .filter(
        (r) =>
          r.profitFactor !== null &&
          r.maxDdPct !== null &&
          r.netReturnPct !== null &&
          r.trades !== null &&
          r.winRatePct !== null,
      )
      .map((r) => ({
        id: r.id,
        engine: r.engine,
        label: `${r.symbol} ${r.timeframe}`,
        profitFactor: r.profitFactor as number,
        maxDdPct: r.maxDdPct as number,
        netReturnPct: r.netReturnPct as number,
        winRatePct: r.winRatePct as number,
        sizeTrades: r.trades as number,
        color: ROSTER_ENGINE_HEX[r.engine] ?? 0x38bdf8,
        sharedIndex: r.sharedSeries ? shared.indexOf(r) : 0,
        sharedCount: r.sharedSeries ? shared.length : 1,
        kind: 'chart' as const,
      }));
  }, [rows]);

  const allBubbles = useMemo<RosterBubble[]>(
    () => [
      ...bubbles,
      ...aggregates.map((a) => ({
        id: a.id,
        engine: a.engine,
        label: a.labelFa,
        profitFactor: a.profitFactor,
        maxDdPct: a.maxDdPct,
        netReturnPct: a.netReturnPct,
        winRatePct: a.winRatePct,
        sizeTrades: a.trades,
        color: a.engine === 'portfolio' ? ROSTER_PORTFOLIO_HEX : (ROSTER_ENGINE_HEX[a.engine] ?? 0x38bdf8),
        sharedIndex: 0,
        sharedCount: 1,
        kind: a.engine === 'portfolio' ? ('portfolio' as const) : ('engine' as const),
      })),
    ],
    [bubbles, aggregates],
  );

  const builder = useMemo(
    () =>
      createRosterBubbleBuilder(
        allBubbles,
        visibilityRef.current,
        (p) => setPick(p),
        (ctrl) => {
          ctrlRef.current = ctrl;
          ctrl.setVisibility(visibilityRef.current);
        },
      ),
    [allBubbles],
  );

  useEffect(() => {
    ctrlRef.current?.setVisibility(visibility);
  }, [visibility]);

  const visibleRows = useMemo(
    () => (engineFilter === 'all' ? rows : rows.filter((r) => r.engine === engineFilter)),
    [rows, engineFilter],
  );

  const pickedRow = pick ? rows.find((r) => r.id === pick.id) ?? null : null;
  const pickedAgg = pick ? aggregates.find((a) => a.id === pick.id) ?? null : null;

  const toggleChart = (e: string) =>
    setVisibility((v) => ({ ...v, charts: { ...v.charts, [e]: !v.charts[e] } }));
  const toggleAgg = (e: string) =>
    setVisibility((v) => ({ ...v, aggregates: { ...v.aggregates, [e]: !v.aggregates[e] } }));
  const toggleLoss = (e: string) =>
    setVisibility((v) => ({ ...v, losses: { ...v.losses, [e]: !v.losses[e] } }));
  const allLossesOn =
    ENGINES.every((e) => visibility.losses[e]) && visibility.portfolioLoss;
  const anyLossesOn =
    ENGINES.some((e) => visibility.losses[e]) || visibility.portfolioLoss;
  // Master state: 'true' all on, 'mixed' some on, 'false' none on.
  const lossesMaster: 'true' | 'mixed' | 'false' = allLossesOn ? 'true' : anyLossesOn ? 'mixed' : 'false';
  const toggleAllLosses = () =>
    setVisibility((v) => {
      const on = !(ENGINES.every((e) => v.losses[e]) && v.portfolioLoss);
      return {
        ...v,
        losses: { engine1: on, engine2: on, engine3: on, engine4: on },
        portfolioLoss: on,
      };
    });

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

  const aggTooltip =
    pick && pickedAgg
      ? {
          screenX: pick.screenX,
          screenY: pick.screenY,
          content: (
            <div className="space-y-1.5 text-right" dir="rtl" data-roster-card="true">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-700/80 pb-1.5">
                <span className="font-bold text-slate-950 dark:text-white">{pickedAgg.labelFa}</span>
              </div>
              {pickedAgg.engine !== 'portfolio' && (
                <div className="text-slate-600 dark:text-slate-300">
                  <EngineTag engine={pickedAgg.engine} />
                </div>
              )}
              {(
                [
                  ['معاملات', pickedAgg.trades.toLocaleString('en-US')],
                  ['نرخ برد (Win Rate)', fmtPct(pickedAgg.winRatePct)],
                  ['بازده ساده (Net Return)', fmtPct(pickedAgg.netReturnPct, true)],
                  ['ضریب سود (Profit Factor)', fmtNum(pickedAgg.profitFactor)],
                  ['بیشترین افت (MaxDD)', fmtPct(pickedAgg.maxDdPct)],
                  [
                    'بازده به افت (Ret/DD)',
                    fmtNum(pickedAgg.maxDdPct > 0 ? pickedAgg.netReturnPct / pickedAgg.maxDdPct : null),
                  ],
                ] as [string, string][]
              ).map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-3">
                  <span className="whitespace-nowrap text-slate-600 dark:text-slate-400">{k}</span>
                  <Ltr className="font-semibold text-slate-900 dark:text-slate-100">{v}</Ltr>
                </div>
              ))}
              <p className="pt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                {pickedAgg.basisFa}
              </p>
              <p className="text-[10px] leading-relaxed text-slate-400 dark:text-slate-500">
                <Ltr>{AGGREGATE_SOURCE}</Ltr>
              </p>
            </div>
          ),
        }
      : null;

  const chip = (
    key: string,
    on: boolean,
    onClick: () => void,
    label: string,
    accent: string,
    shape: 'dot' | 'ring' | 'diamond' = 'dot',
    mixed = false,
  ) => (
    <button
      key={key}
      type="button"
      aria-pressed={mixed ? 'mixed' : on}
      data-roster-mixed={mixed ? 'true' : undefined}
      onClick={onClick}
      data-roster-chip={key}
      className={"inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors " + (
        on || mixed
          ? 'border-slate-400/70 dark:border-slate-500/70 bg-white dark:bg-[#11192B] text-slate-950 dark:text-white'
          : 'border-slate-300/60 dark:border-slate-800 bg-transparent text-slate-400 dark:text-slate-500 line-through decoration-slate-400/60'
      )}
    >
      <span
        aria-hidden="true"
        className={"inline-block h-2.5 w-2.5 shrink-0 " + (
          shape === 'diamond' ? 'rotate-45 rounded-[1px]' : 'rounded-full'
        ) + (shape === 'ring' ? ' border-2 bg-transparent' : '')}
        style={
          shape === 'ring'
            ? { borderColor: accent, opacity: on || mixed ? 1 : 0.4 }
            : { backgroundColor: accent, opacity: on ? 1 : mixed ? 0.7 : 0.4 }
        }
      />
      <span>{label}</span>
    </button>
  );

  return (
    <div className="space-y-3" data-roster-panel="true">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 text-right">
          {view === '3d'
            ? 'هر کره یک چارت زنده است؛ برای دیدن کارنامه روی هر کره بزنید.'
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
          {/* Visibility chips: charts and aggregate of each engine, plus the portfolio */}
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="نمایش یا پنهان کردن کره‌ها"
            data-roster-toggles="true"
          >
            {ENGINES.map((e) => (
              <span
                key={e}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 dark:border-slate-800/80 px-1 py-0.5"
              >
                <span className="px-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                  {ENGINE_SHORT[e]}
                </span>
                {chip(e + '-charts', visibility.charts[e], () => toggleChart(e), 'چارت‌ها', ROSTER_ENGINE_ACCENT[e])}
                {chip(e + '-agg', visibility.aggregates[e], () => toggleAgg(e), 'کل موتور', ROSTER_ENGINE_ACCENT[e], 'ring')}
                {chip(e + '-loss', visibility.losses[e], () => toggleLoss(e), 'ضرر', '#F87171')}
              </span>
            ))}
            {chip(
              'portfolio',
              visibility.portfolio,
              () => setVisibility((v) => ({ ...v, portfolio: !v.portfolio })),
              'کل سبد',
              '#F5C542',
              'diamond',
            )}
            {chip(
              'portfolio-loss',
              visibility.portfolioLoss,
              () => setVisibility((v) => ({ ...v, portfolioLoss: !v.portfolioLoss })),
              'ضرر کل سبد',
              '#F87171',
              'diamond',
            )}
            {chip('losses-all', allLossesOn, toggleAllLosses, 'نمایش ضررها', '#FB923C', 'dot', lossesMaster === 'mixed')}
          </div>

          <ThreeChartViewport
            sceneKey={`roster-${bubbles.length}`}
            builder={builder}
            theme={theme}
            cameraPosition={[6.2, 4.2, 12.6]}
            cameraTarget={[0, 0.2, 0]}
            fitPoints={ROSTER_FIT_POINTS}
            fov={42}
            minDistance={5}
            maxDistance={28}
            autoRotateDefault
            autoRotateSpeed={0.45}
            ariaLabel="نمودار سه‌بعدی حبابی کارنامهٔ ۲۳ چارت زنده"
            className="roster-3d-viewport h-[460px] sm:h-[540px] lg:h-[820px]"
            onFallback2D={() => setView('table')}
            tooltip={tooltip ?? aggTooltip}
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
              <span>اندازهٔ کرهٔ چارت‌ها: تعداد معاملات</span>
            </span>
            <span>محور افقی: ضریب سود (Profit Factor)</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 rounded-full border-2 border-slate-400" aria-hidden="true" />
              <span>کرهٔ حلقه‌دار: کل هر موتور</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rotate-45 rounded-[1px] bg-[#F5C542]" aria-hidden="true" />
              <span>هشت‌وجهی طلایی: کل سبد</span>
            </span>
            <span>بالای کف: کره‌ها رو به بالا، ارتفاع = بازده ساده (Net Return)، با مقیاس فشرده تا بازده چارت‌ها کنار بازده کل موتورها و سبد خوانا بماند</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 rounded-full border border-rose-400 bg-rose-900/70" aria-hidden="true" />
              <span>زیر کف: زیر هر کرهٔ نمایان یک نشان ضرر هم‌رنگ موتور با لبهٔ قرمز، درست زیر همان کره؛ عمق = بیشترین افت سرمایه (Max Drawdown) رسمی، خطی از ۰ تا ‎−۲۵٪</span>
            </span>
            <span className="font-semibold text-amber-700 dark:text-[#D4AF37]">مقیاس بالا و پایین کف متفاوت است</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 rounded-[2px] bg-rose-400/40" aria-hidden="true" />
              <span>صفحهٔ صورتی: مرز سوددهی (ضریب سود = ۱)</span>
            </span>
            <span>محور عمق: نرخ برد (Win Rate)، با مقدار رسمی هر چارت و نرخ برد رسمی تمام تاریخچهٔ هر موتور و کل سبد</span>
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
