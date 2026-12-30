import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Box, Table2 } from 'lucide-react';
import type { ResultsData, ThemeMode } from '../../data/types';
import {
  buildClusterViews,
  type ClusterModelKey,
  type ClusterSeries,
  type Period,
  type PeriodStats,
} from '../../data/clusterRoster';
import {
  createRosterBubbleBuilder,
  type RosterBubble,
  type RosterBubbleController,
  type RosterBubblePick,
  type RosterSceneOptions,
  type RosterVisibility,
} from '../../three/charts/rosterBubbleChart';
import { ThreeChartViewport } from '../ThreeChartViewport';
import './vol4.css';

const PERIOD_FA: Record<Period, string> = { train: 'آموزش', oos: 'آزمون', all: 'کل خوشه' };

// Axis domains adapted to the cluster ranges (PF about 1.3-2.3, returns up to the
// Engine 1 totals), keeping the roster logic: PF=1 plane, log return above the
// floor, linear drawdown below it.
const DOMAINS = { pfMin: 0.9, pfMax: 2.5, wrMin: 32, wrMax: 56, retMax: 250, ddMax: 20, retK: 10 };
const TICKS = {
  pf: [1.0, 1.2, 1.4, 1.6, 1.8, 2.0, 2.2, 2.4],
  pfNarrow: [1.0, 1.4, 1.8, 2.2],
  wr: [35, 40, 45, 50, 55],
  wrNarrow: [35, 45, 55],
  ret: [10, 25, 50, 100, 200],
  retNarrow: [10, 50, 200],
  dd: [0, 5, 10, 15, 20],
  ddNarrow: [5, 10, 15, 20],
};
const PALETTE: RosterSceneOptions['palette'] = {
  dark: { floor: 0x1e1b4b, grid: 0x2dd4bf, wall: 0x4338ca, plane: 0x818cf8 },
  light: { floor: 0xe0e7ff, grid: 0x0f766e, wall: 0x6366f1, plane: 0x6366f1 },
};

const FIT_POINTS: [number, number, number][] = (() => {
  const pts: [number, number, number][] = [];
  for (const x of [-6.4, 8.6]) for (const y of [6.0, -6.9]) for (const z of [-7.4, 5.4]) pts.push([x, y, z]);
  return pts;
})();

const fmtPct = (v: number, signed = false) => (signed && v > 0 ? '+' : '') + v.toFixed(2) + '%';
const fmtNum = (v: number, d = 2) => v.toFixed(d);
const cv = (o: Record<string, string>) => o as CSSProperties;
void cv;

function Ltr({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={'inline-block font-mono tabular-nums ' + className} dir="ltr">
      {children}
    </span>
  );
}

interface MarkerInfo {
  series: ClusterSeries;
  period: Period;
  stats: PeriodStats;
}

interface Toggles {
  hidden: Record<string, boolean>;
  train: boolean;
  oos: boolean;
  arrows: boolean;
  losses: boolean;
  all: boolean;
}

const DEFAULT_TOGGLES: Toggles = { hidden: {}, train: true, oos: true, arrows: true, losses: true, all: true };

export function ClusterRoster3D({ results, theme, id }: { results: ResultsData; theme: ThemeMode; id?: string }) {
  const { views } = useMemo(() => buildClusterViews(results), [results]);
  const [model, setModel] = useState<ClusterModelKey>('kmeans_k4');
  const [view, setView] = useState<'3d' | 'table'>('3d');
  const [t, setT] = useState<Toggles>(DEFAULT_TOGGLES);
  const [pick, setPick] = useState<RosterBubblePick | null>(null);
  const ctrlRef = useRef<RosterBubbleController | null>(null);

  const current = views.find((v) => v.key === model) ?? views[0];

  const markers = useMemo(() => {
    const map = new Map<string, MarkerInfo>();
    if (!current) return map;
    for (const s of current.series) {
      for (const period of ['train', 'oos', 'all'] as Period[]) {
        map.set(s.id + '-' + period, { series: s, period, stats: s[period] });
      }
    }
    return map;
  }, [current]);

  const bubbles = useMemo<RosterBubble[]>(() => {
    const out: RosterBubble[] = [];
    for (const [mid, m] of markers) {
      out.push({
        id: mid,
        engine: 'cluster',
        label: m.series.code,
        profitFactor: m.stats.PF,
        maxDdPct: m.stats.MaxDDPct,
        netReturnPct: m.stats.NetPct,
        winRatePct: m.stats.WR,
        sizeTrades: m.stats.N,
        color: m.series.color,
        sharedIndex: 0,
        sharedCount: 1,
        kind: 'chart',
        look: m.period === 'train' ? 'soft' : m.period === 'all' ? 'whole' : 'solid',
      });
    }
    return out;
  }, [markers]);

  const arrows = useMemo(
    () =>
      current
        ? current.series.map((s) => ({ from: s.id + '-train', to: s.id + '-oos', color: s.color }))
        : [],
    [current],
  );

  const visibility = useMemo<RosterVisibility>(() => {
    const ids: Record<string, boolean> = {};
    for (const [mid, m] of markers) {
      const seriesOn = !t.hidden[m.series.id];
      ids[mid] = seriesOn && t[m.period];
    }
    return {
      charts: {},
      aggregates: {},
      portfolio: false,
      losses: { cluster: t.losses },
      portfolioLoss: false,
      ids,
      arrows: t.arrows,
    };
  }, [markers, t]);
  const visRef = useRef(visibility);
  visRef.current = visibility;

  const builder = useMemo(
    () =>
      createRosterBubbleBuilder(
        bubbles,
        visRef.current,
        (p) => setPick(p),
        (ctrl) => {
          ctrlRef.current = ctrl;
          ctrl.setVisibility(visRef.current);
        },
        undefined,
        {
          domains: DOMAINS,
          ticks: TICKS,
          arrows,
          markerShape: 'crystal',
          palette: PALETTE,
          spin: 0.25,
          autoLayoutLabels: true,
          radiusScale: 1.15,
          noNameLabels: true,
        },
      ),
    [bubbles, arrows],
  );

  useEffect(() => {
    ctrlRef.current?.setVisibility(visibility);
    setPick(null);
  }, [visibility]);

  if (!current) return null;

  const picked = pick ? markers.get(pick.id) : undefined;
  const tooltip =
    pick && picked
      ? {
          screenX: pick.screenX,
          screenY: pick.screenY,
          content: (
            <div className="space-y-1.5 text-right" dir="rtl" data-cluster-card="true">
              <div className="flex items-center gap-2 border-b border-slate-200/80 dark:border-slate-700/80 pb-1.5 font-bold text-slate-950 dark:text-white">
                <span className="inline-block h-2.5 w-2.5 rotate-45 rounded-[1px]" style={{ backgroundColor: picked.series.css }} aria-hidden="true" />
                <Ltr>{picked.series.code}</Ltr>
                {picked.series.nameFa && <span>{picked.series.nameFa}</span>}
              </div>
              <div className="text-slate-600 dark:text-slate-300">
                {picked.period === 'all' ? 'کل خوشه: آموزش و آزمون با هم' : 'دورهٔ ' + PERIOD_FA[picked.period]}
                {picked.period === 'train' ? ' (بلور نیمه‌شفاف)' : picked.period === 'all' ? ' (بلور بزرگ با قاب بیرونی)' : ' (بلور توپر)'}
              </div>
              {(
                [
                  ['معاملات', picked.stats.N.toLocaleString('en-US'), 'N', picked.stats.N],
                  ['ضریب سود (PF)', fmtNum(picked.stats.PF), 'PF', picked.stats.PF],
                  ['نرخ برد (WR)', fmtPct(picked.stats.WR), 'WR', picked.stats.WR],
                  ['بازده ساده', fmtPct(picked.stats.NetPct, true), 'NetPct', picked.stats.NetPct],
                  ['میانگین R', fmtNum(picked.stats.AvgR, 3), 'AvgR', picked.stats.AvgR],
                  ['بیشترین افت', fmtPct(picked.stats.MaxDDPct), 'MaxDDPct', picked.stats.MaxDDPct],
                ] as [string, string, string, number][]
              ).map(([k, v, key, raw]) => (
                <div key={k} className="flex items-center justify-between gap-3">
                  <span className="whitespace-nowrap text-slate-600 dark:text-slate-400">{k}</span>
                  <Ltr className="font-semibold text-slate-900 dark:text-slate-100">
                    <span data-cv-tip={key} data-cv-value={raw}>{v}</span>
                  </Ltr>
                </div>
              ))}
            </div>
          ),
        }
      : null;

  const chip = (key: string, on: boolean, onClick: () => void, label: React.ReactNode, accent: string, shape: 'diamond' | 'soft' | 'whole' | 'line' = 'diamond') => (
    <button
      key={key}
      type="button"
      aria-pressed={on}
      data-cv-chip={key}
      onClick={onClick}
      className={
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ' +
        (on
          ? 'border-indigo-400/70 dark:border-teal-400/60 bg-indigo-50 dark:bg-[#151a3a] text-slate-950 dark:text-white'
          : 'border-slate-300/60 dark:border-slate-800 bg-transparent text-slate-400 dark:text-slate-500 line-through decoration-slate-400/60')
      }
    >
      <span
        aria-hidden="true"
        className={
          'inline-block shrink-0 ' +
          (shape === 'line' ? 'h-[2px] w-3.5 rounded-full' : 'h-2.5 w-2.5 rotate-45 rounded-[1px] ') +
          (shape === 'soft' ? ' border-2 bg-transparent' : shape === 'whole' ? ' h-3 w-3 border-2 border-current outline outline-1 outline-offset-1' : '')
        }
        style={
          shape === 'soft'
            ? { borderColor: accent, opacity: on ? 1 : 0.4 }
            : { backgroundColor: accent, opacity: on ? 1 : 0.4 }
        }
      />
      <span>{label}</span>
    </button>
  );

  const rows = current.series;

  return (
    <section id={id} className="rc rc-chart v4 space-y-3" data-v4="cluster-roster" data-cv-model={current.key} dir="rtl">
      <div className="rc-head">
        <span className="rc-kind">نمودار سه‌بعدی خوشه‌ها</span>
        <strong>جابه‌جایی هر خوشه از آموزش تا آزمون</strong>
      </div>
      <p className="v4-text leading-loose">
        هر خوشه دو بار رسم شده است: یک بلور نیمه‌شفاف برای دورهٔ آموزش و یک بلور توپر برای دورهٔ آزمونِ ندیده، و فلشی از اولی به دومی.
        بلور بزرگ‌ترِ دارای قاب بیرونی، «کل خوشه» است و آمار هر خوشه را در آموزش و آزمون با هم نشان می‌دهد. فلش کوتاه یعنی خوشه پایدار مانده و فلش بلند یعنی رفتارش در دورهٔ آزمون عوض شده است.
      </p>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="rc-chips" role="tablist" aria-label="مدل خوشه‌بندی نمودار سه‌بعدی">
          {views.map((v) => (
            <button
              key={v.key}
              type="button"
              role="tab"
              aria-selected={current.key === v.key}
              data-cv-view={v.key}
              onClick={() => {
                setModel(v.key);
                setT((x) => ({ ...x, hidden: {} }));
              }}
            >
              {v.label}
            </button>
          ))}
        </div>
        <div role="tablist" aria-label="نمای نمودار خوشه‌ها" className="flex items-center gap-1 rounded-xl bg-slate-200/75 dark:bg-slate-900/90 border border-slate-300/60 dark:border-slate-800 p-1">
          {(
            [
              ['3d', 'نمودار سه‌بعدی', <Box key="b" className="h-3.5 w-3.5" />],
              ['table', 'نمایش جدول', <Table2 key="t" className="h-3.5 w-3.5" />],
            ] as ['3d' | 'table', string, React.ReactNode][]
          ).map(([k, label, icon]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={view === k}
              data-cv-display={k}
              onClick={() => setView(k)}
              className={
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ' +
                (view === k ? 'bg-white dark:bg-[#151a3a] text-indigo-700 dark:text-teal-300 shadow-xs' : 'text-slate-600 dark:text-slate-400')
              }
            >
              {icon}
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {view === '3d' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="نمایش یا پنهان کردن بلورها" data-cv-toggles="true">
            {current.series.map((s) =>
              chip(
                s.id,
                !t.hidden[s.id],
                () => setT((x) => ({ ...x, hidden: { ...x.hidden, [s.id]: !x.hidden[s.id] } })),
                <>
                  <Ltr>{s.code}</Ltr>
                  {s.nameFa ? ' ' + s.nameFa : ''}
                </>,
                s.css,
              ),
            )}
            {chip('train', t.train, () => setT((x) => ({ ...x, train: !x.train })), 'آموزش', '#818cf8', 'soft')}
            {chip('oos', t.oos, () => setT((x) => ({ ...x, oos: !x.oos })), 'آزمون', '#818cf8')}
            {chip('all', t.all, () => setT((x) => ({ ...x, all: !x.all })), 'کل خوشه', '#6366f1', 'whole')}
            {chip('arrows', t.arrows, () => setT((x) => ({ ...x, arrows: !x.arrows })), 'فلش جابه‌جایی', '#2dd4bf', 'line')}
            {chip('losses', t.losses, () => setT((x) => ({ ...x, losses: !x.losses })), 'ضررها', '#F87171')}
          </div>

          <ThreeChartViewport
            sceneKey={'cluster-roster-' + current.key}
            builder={builder}
            theme={theme}
            cameraPosition={[6.2, 4.2, 12.6]}
            cameraTarget={[0, 0.2, 0]}
            fitPoints={FIT_POINTS}
            desktopFitScale={0.9}
            fov={42}
            minDistance={5}
            maxDistance={28}
            autoRotateDefault
            autoRotateSpeed={0.45}
            ariaLabel="نمودار سه‌بعدی بلورهای خوشه‌های موتور ۱، آموزش در برابر آزمون"
            className="roster-3d-viewport h-[460px] sm:h-[540px] lg:h-[640px]"
            onFallback2D={() => setView('table')}
            tooltip={tooltip}
          />

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-indigo-200/80 dark:border-indigo-900/70 bg-indigo-50/50 dark:bg-[#0d1030]/70 px-3 py-2.5 text-[11px] text-slate-700 dark:text-slate-300" data-cv-legend="true">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rotate-45 rounded-[1px] border-2 border-indigo-400" aria-hidden="true" />
              <span>بلور نیمه‌شفاف: دورهٔ آموزش</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rotate-45 rounded-[1px] bg-indigo-400" aria-hidden="true" />
              <span>بلور توپر: دورهٔ آزمون</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 rotate-45 rounded-[1px] border border-indigo-700 bg-indigo-400" aria-hidden="true" />
              <span>بلور بزرگ با قاب بیرونی: کل خوشه (آموزش و آزمون با هم)</span>
            </span>
            <span>فلش: جابه‌جایی خوشه از آموزش به آزمون</span>
            <span>اندازهٔ بلور: تعداد معاملات</span>
            <span>محور افقی: ضریب سود (Profit Factor)، صفحهٔ بنفش: مرز سوددهی PF=1</span>
            <span>بالای کف: ارتفاع = بازده ساده (Net Return)، با مقیاس فشردهٔ لگاریتمی</span>
            <span>زیر کف: قرص‌های شش‌ضلعی هم‌رنگ خوشه با لبهٔ قرمز، عمق = بیشترین افت سرمایه، خطی از ۰ تا ‎−۲۰٪</span>
            <span>محور عمق: نرخ برد (Win Rate)</span>
            <span className="font-semibold text-indigo-700 dark:text-teal-300">مقیاس بالا و پایین کف متفاوت است</span>
            {current.key !== 'kmeans_k4' && <span className="basis-full text-slate-500 dark:text-slate-400">شمارهٔ خوشه‌ها در این مدل ربطی به چهار خوشهٔ اصلی ندارد.</span>}
          </div>
        </div>
      ) : (
        <ClusterTable rows={rows} model={current.key} />
      )}
    </section>
  );
}

function ClusterTable({ rows, model }: { rows: ClusterSeries[]; model: string }) {
  const cell = (s: ClusterSeries, p: Period, k: keyof PeriodStats, text: string) => (
    <Ltr>
      <span data-cv-cell={model + '|' + s.code + '|' + p + '|' + k} data-cv-value={s[p][k]}>
        {text}
      </span>
    </Ltr>
  );
  const metrics = (s: ClusterSeries, p: Period): [keyof PeriodStats, string, string][] => [
    ['N', 'معاملات', s[p].N.toLocaleString('en-US')],
    ['PF', 'ضریب سود', fmtNum(s[p].PF)],
    ['WR', 'نرخ برد', fmtPct(s[p].WR)],
    ['NetPct', 'بازده ساده', fmtPct(s[p].NetPct, true)],
    ['AvgR', 'میانگین R', fmtNum(s[p].AvgR, 3)],
    ['MaxDDPct', 'بیشترین افت', fmtPct(s[p].MaxDDPct)],
  ];
  return (
    <div className="space-y-5" data-cv-table="true">
      {(['train', 'oos', 'all'] as Period[]).map((p) => (
        <div key={p} className="overflow-hidden rounded-2xl border border-indigo-200/80 dark:border-indigo-900/70 bg-white dark:bg-[#0B111E]">
          <div className="px-4 pt-3 pb-2 text-sm font-bold text-indigo-700 dark:text-teal-300">{p === 'all' ? 'کل خوشه (آموزش و آزمون با هم)' : 'دورهٔ ' + PERIOD_FA[p]}</div>
          <ul className="divide-y divide-slate-200/65 dark:divide-slate-800/65 sm:hidden">
            {rows.map((s) => (
              <li key={s.id} className="px-4 py-3 space-y-2">
                <div className="flex items-center gap-2 font-semibold text-slate-950 dark:text-white">
                  <span className="inline-block h-2.5 w-2.5 rotate-45 rounded-[1px]" style={{ backgroundColor: s.css }} aria-hidden="true" />
                  <Ltr>{s.code}</Ltr>
                  <span>{s.nameFa}</span>
                </div>
                <dl className="grid grid-cols-3 gap-2 text-xs">
                  {metrics(s, p).map(([k, label, text]) => (
                    <div key={k} className="flex flex-col gap-0.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 px-2 py-1.5">
                      <dt className="text-[10.5px] text-slate-500 dark:text-slate-400">{label}</dt>
                      <dd>{cell(s, p, k, text)}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
          <table className="hidden sm:table w-full text-right border-collapse">
            <thead>
              <tr className="border-y border-slate-200/85 dark:border-slate-800/85 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4 font-semibold">خوشه</th>
                {metrics(rows[0], p).map(([k, label]) => (
                  <th key={k} className="py-2.5 px-3 font-semibold">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/65 dark:divide-slate-800/65 text-sm">
              {rows.map((s) => (
                <tr key={s.id}>
                  <td className="py-3 px-4 text-slate-950 dark:text-white">
                    <span className="inline-flex items-center gap-2">
                      <span className="inline-block h-2.5 w-2.5 rotate-45 rounded-[1px]" style={{ backgroundColor: s.css }} aria-hidden="true" />
                      <Ltr className="font-semibold">{s.code}</Ltr>
                      <span>{s.nameFa}</span>
                    </span>
                  </td>
                  {metrics(s, p).map(([k, , text]) => (
                    <td key={k} className="py-3 px-3 text-xs">{cell(s, p, k, text)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}
