import { useState, type CSSProperties } from 'react';
import { BarChart3, Table2 } from 'lucide-react';
import type { ClusterSplitStats, KMeansClusterSummary, ResultsData } from '../../data/types';
import { CLUSTER_COLORS_CSS } from '../../three/charts/chartUtils';
import './vol4.css';

/** Names follow the feature profiles of the stage40.3 K-Means run. */
export const CLUSTER_NAMES = ['بازار کم‌رمق', 'روند پرشتاب', 'هم‌جهت و شفاف', 'اصلاح عمیق'];

const FEATURES: Record<string, [string, string]> = {
  crs_aligned: ['قدرت روند در جهت معامله', 'CRS aligned'],
  crs_abs: ['اندازهٔ قدرت روند', 'CRS absolute'],
  is_gray_crs: ['روند کم‌رمق', 'Gray CRS'],
  stsm_aligned: ['شتاب روند در جهت معامله', 'STSM aligned'],
  stsm_abs: ['اندازهٔ شتاب روند', 'STSM absolute'],
  bar_body_ratio: ['سهم بدنهٔ کندل ورود', 'Bar body ratio'],
  bar_range_atr: ['بلندی کندل ورود', 'Bar range / ATR'],
  bar_dir_aligned: ['هم‌جهتی کندل ورود', 'Bar direction aligned'],
  zone_width_atr: ['پهنای ناحیه', 'Zone width / ATR'],
  sl_atr: ['فاصلهٔ حد ضرر', 'SL / ATR'],
  tp5_sl_ratio: ['فضای سود به ریسک', 'TP5 / SL'],
  cost_r: ['هزینهٔ معامله', 'Cost in R'],
  vol_ratio: ['نسبت نوسان', 'Volatility ratio'],
  dist_1d_ema50_atr: ['فاصله از میانگین روزانه', 'Distance to 1D EMA 50'],
  retr_20: ['عمق اصلاح', 'Retracement 20'],
  zscore_20: ['فاصله از میانگین ۲۰ کندل', 'Z-score 20'],
  rsi_14_aligned: ['قدرت نسبی در جهت معامله', 'RSI 14 aligned'],
  is_intraday: ['چارت درون‌روزی', 'Intraday chart'],
  side: ['جهت معامله (خرید مثبت)', 'Side (long +1)'],
};

const cv = (o: Record<string, string>) => o as CSSProperties;
const signed = (v: number, d: number) => `${v > 0 ? '+' : ''}${v.toFixed(d)}`;
const fa = (n: number) => n.toLocaleString('fa-IR');

function Chips<T extends string>({ label, value, onChange, options }: {
  label: string; value: T; onChange: (v: T) => void; options: [T, string][];
}) {
  return (
    <div className="rc-chips" role="tablist" aria-label={label}>
      {options.map(([id, text]) => (
        <button key={id} type="button" role="tab" aria-selected={value === id} onClick={() => onChange(id)}>{text}</button>
      ))}
    </div>
  );
}

export function ClusterHeatmap({ results, id }: { results: ResultsData; id?: string }) {
  const [period, setPeriod] = useState<'train' | 'oos'>('train');
  const [order, setOrder] = useState<'spread' | 'group'>('spread');
  const [pick, setPick] = useState<[number, number] | null>(null);
  const k4 = results.analysis1_unsupervised.kmeans_k4;
  const feats = results.meta.cluster_features;
  if (!k4 || !k4.clusters.every((c) => c.feature_z && c.feature_z_oos)) return null;
  const cl = k4.clusters;
  const z = (c: KMeansClusterSummary, f: number) => (period === 'train' ? c.feature_z! : c.feature_z_oos!)[f];
  const mean = (c: KMeansClusterSummary, f: number) => (period === 'train' ? c.feature_mean : c.feature_mean_oos)?.[f];
  const spread = (f: number) => { const v = cl.map((c) => c.feature_z![f]); return Math.max(...v) - Math.min(...v); };
  const rows = feats.map((_, i) => i);
  if (order === 'spread') rows.sort((a, b) => spread(b) - spread(a));
  const name = (f: number) => FEATURES[feats[f]] ?? [feats[f], feats[f]];
  const pc = pick ? cl[pick[0]] : null;

  return (
    <section id={id} className="rc rc-chart v4" data-v4="heatmap">
      <div className="rc-head">
        <span className="rc-kind">نقشهٔ حرارتی ویژگی‌ها</span>
        <strong>سیمای هر خوشه</strong>
      </div>
      <div className="v4-text">
        این نقشه نشان می‌دهد هر خوشه با کدام ویژگی‌های لحظهٔ ورود شکل گرفته است. عدد هر خانه میانگین استانداردشدهٔ آن ویژگی در همان خوشه است؛ صفر یعنی برابر با میانگین دورهٔ آموزش. آبی بالاتر و قرمز پایین‌تر از آن میانگین است و هیچ‌کدام معنای خوب یا بد ندارد.
      </div>
      <div className="v4-bar-row">
        <Chips label="دوره" value={period} onChange={setPeriod} options={[['train', 'دورهٔ آموزش'], ['oos', 'دورهٔ آزمون']]} />
        <Chips label="ترتیب ویژگی‌ها" value={order} onChange={setOrder} options={[['spread', 'متمایزترین‌ها اول'], ['group', 'ترتیب موضوعی']]} />
      </div>
      <div className="rc-legend" dir="ltr" style={{ alignItems: 'center' }}>
        <span className="rc-num" style={{ fontSize: 11 }}>−1.4</span><span className="v4-ramp" /><span className="rc-num" style={{ fontSize: 11 }}>+1.4</span>
        <span dir="rtl">انحراف معیار از میانگین</span>
      </div>
      <div className="v4-heat">
        <div className="v4-hrow head">
          <div />
          {cl.map((c) => {
            const s = c[period];
            return (
              <div key={c.cluster} className="v4-hcol" style={cv({ '--c': CLUSTER_COLORS_CSS[c.cluster] })}>
                <b>C{c.cluster}</b>
                <span>{CLUSTER_NAMES[c.cluster]}</span>
                <small>{s.N}</small>
                <div className="v4-split" title={`${s.Wins} W / ${s.Losses} L`}><i style={{ width: `${s.WR}%` }} /></div>
              </div>
            );
          })}
        </div>
        {rows.map((f) => (
          <div key={feats[f]} className="v4-hrow">
            <div className="v4-hlabel"><b dir="rtl">{name(f)[0]}</b><small>{name(f)[1]}</small></div>
            {cl.map((c, ci) => {
              const v = z(c, f);
              const on = pick?.[0] === ci && pick[1] === f;
              return (
                <button key={ci} type="button" className={`rc-cell${on ? ' on' : ''}`}
                  style={cv({ '--c': v >= 0 ? 'var(--v4-pos)' : 'var(--v4-neg)', '--k': `${Math.round(8 + 62 * Math.min(1, Math.abs(v) / 1.4))}%` })}
                  title={`C${c.cluster} · ${name(f)[1]}: ${signed(v, 4)}σ`}
                  aria-label={`C${c.cluster} ${name(f)[0]}: ${signed(v, 4)}`}
                  onMouseEnter={() => setPick([ci, f])} onFocus={() => setPick([ci, f])} onClick={() => setPick([ci, f])}>
                  {signed(v, 2)}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <div className="rc-tip v4-tip" aria-live="polite">
        {pick && pc ? (
          <>
            <div className="rc-tip-head"><span><bdi dir="ltr" className="rc-num">C{pc.cluster}</bdi> · {name(pick[1])[0]}</span><bdi dir="ltr" className="rc-hint">{name(pick[1])[1]}</bdi></div>
            <dl>
              <div><dt>فاصله از میانگین</dt><dd className="rc-num" dir="ltr">{signed(z(pc, pick[1]), 4)}σ</dd></div>
              {mean(pc, pick[1]) !== undefined && <div><dt>میانگین خام خوشه</dt><dd className="rc-num" dir="ltr">{mean(pc, pick[1])!.toFixed(4)}</dd></div>}
              {k4.feature_train_mean && <div><dt>میانگین خام آموزش</dt><dd className="rc-num" dir="ltr">{k4.feature_train_mean[pick[1]].toFixed(4)}</dd></div>}
            </dl>
          </>
        ) : <span className="rc-hint">روی هر خانه بزنید یا نشانگر را نگه دارید تا مقدار دقیق آن دیده شود.</span>}
      </div>
      <div className="rc-hint">عدد زیر نام هر خوشه تعداد معاملات آن دوره است و نوار سبز و قرمز سهم برد و باخت را نشان می‌دهد. چون شتاب روند همیشه هم‌جهت با معامله است، دو ردیف مربوط به آن یکسان‌اند.</div>
    </section>
  );
}

type MetricKey = 'PF' | 'NetR' | 'NetPct' | 'WR' | 'AvgR' | 'MaxDDR' | 'MaxDDPct' | 'N';
const METRICS: { k: MetricKey; fa: string; fmt: (v: number) => string; hint: string }[] = [
  { k: 'PF', fa: 'ضریب سود', fmt: (v) => v.toFixed(2), hint: 'مجموع سود تقسیم بر مجموع زیان معاملات همان خوشه، با وزن ریسک زنده. خط‌چین نقطهٔ سربه‌سر است.' },
  { k: 'NetR', fa: 'سود خالص', fmt: (v) => `${signed(v, 1)}R`, hint: 'جمع سود و زیان معاملات، بر حسب واحد ریسک هر معامله.' },
  { k: 'NetPct', fa: 'بازده', fmt: (v) => `${signed(v, 1)}%`, hint: 'بازده تجمعی بدون سود مرکب، با وزن ریسک زنده.' },
  { k: 'WR', fa: 'نرخ برد', fmt: (v) => `${v.toFixed(1)}%`, hint: 'درصد معاملاتی که با سود بسته شده‌اند.' },
  { k: 'AvgR', fa: 'میانگین هر معامله', fmt: (v) => `${signed(v, 3)}R`, hint: 'میانگین سود یا زیان یک معامله، بر حسب واحد ریسک.' },
  { k: 'MaxDDR', fa: 'بیشترین افت', fmt: (v) => `${v.toFixed(1)}R`, hint: 'بزرگ‌ترین افت از قله تا کف در منحنی تجمعی همان خوشه، به ترتیب زمان بسته شدن معاملات.' },
  { k: 'MaxDDPct', fa: 'بیشترین افت درصدی', fmt: (v) => `${v.toFixed(1)}%`, hint: 'بزرگ‌ترین افت از قله تا کف در منحنی بازده تجمعی همان خوشه، با وزن ریسک زنده.' },
  { k: 'N', fa: 'تعداد معاملات', fmt: (v) => v.toLocaleString('en-US'), hint: 'تعداد معاملات هر خوشه در هر دوره.' },
];
const val = (s: ClusterSplitStats, k: MetricKey): number => (k === 'N' ? s.N : s.exact?.[k] ?? s[k] ?? 0);
const SERIES = [['train', 'آموزش', 'var(--v4-train)'], ['oos', 'آزمون', 'var(--v4-oos)'], ['all', 'کل', 'var(--v4-all)']] as const;

type ModelKey = 'kmeans_k4' | 'kmeans_optimal' | 'gmm_optimal';

export function ClusterPerformance({ results, id }: { results: ResultsData; id?: string }) {
  const [metric, setMetric] = useState<MetricKey>('PF');
  const [table, setTable] = useState(false);
  const [withAll, setWithAll] = useState(false);
  const [model, setModel] = useState<ModelKey>('kmeans_k4');
  const a = results.analysis1_unsupervised;
  const models: [ModelKey, string][] = ([['kmeans_k4', 'چهار خوشه'], ['kmeans_optimal', (a.best_km_K ?? 2) === 2 ? 'دو خوشه' : `${fa(a.best_km_K!)} خوشه`], ['gmm_optimal', (a.best_gmm_K ?? 5) === 5 ? 'پنج ابر احتمالی' : `${fa(a.best_gmm_K!)} ابر احتمالی`]] as [ModelKey, string][])
    .filter(([k]) => (a[k] as { clusters?: unknown } | undefined)?.clusters && !(k === 'kmeans_optimal' && a.best_km_K === 4));
  const clusters = (a[model] as { clusters: KMeansClusterSummary[] } | undefined)?.clusters;
  if (!clusters) return null;
  const m = METRICS.find((x) => x.k === metric)!;
  const series = SERIES.filter(([s]) => s !== 'all' || withAll);
  const vals = clusters.flatMap((c) => series.map(([s]) => (c[s] ? val(c[s]!, metric) : 0)));
  const lo = Math.min(0, ...vals), hi = Math.max(metric === 'PF' ? 1.2 : 0, ...vals) || 1;
  const pos = (v: number) => ((v - lo) / (hi - lo)) * 100;
  const color = (c: KMeansClusterSummary) => (model === 'kmeans_k4' ? CLUSTER_COLORS_CSS[c.cluster] : 'var(--rc-faint)');
  const title = (c: KMeansClusterSummary) => (model === 'kmeans_k4' ? CLUSTER_NAMES[c.cluster] : '');
  const show = (s: ClusterSplitStats | undefined, mm = m) => (!s || (s.N === 0 && mm.k !== 'N') ? '—' : mm.fmt(val(s, mm.k)));
  const groups: { key: string; label: string; code?: string; c: string; d: Partial<Record<'train' | 'oos' | 'all', ClusterSplitStats>> }[] = [
    ...clusters.map((c) => ({ key: `c${c.cluster}`, code: `C${c.cluster}`, label: title(c), c: color(c), d: c })),
    { key: 'tot', label: 'کل موتور ۱', c: 'var(--rc-ink)', d: results.meta },
  ];

  return (
    <section id={id} className="rc rc-chart v4" data-v4="performance">
      <div className="rc-head">
        <span className="rc-kind">کارنامهٔ خوشه‌ها</span>
        <strong>آموزش در برابر آزمون</strong>
      </div>
      <div className="v4-text">کارنامهٔ هر خوشه در دورهٔ آموزش، که مرز خوشه‌ها روی آن ساخته شد، کنار کارنامهٔ همان خوشه در دورهٔ آزمونِ ندیده آمده است.</div>
      <Chips label="مدل خوشه‌بندی" value={model} onChange={setModel} options={models} />
      <Chips label="شاخص" value={metric} onChange={setMetric} options={METRICS.map((x) => [x.k, x.fa])} />
      {!table ? (
        <>
          <div className="rc-legend" style={{ alignItems: 'center' }}>
            {series.map(([s, l, c]) => <span key={s} className="rc-leg"><i style={{ background: c }} />{s === 'all' ? 'کل دوره' : `دورهٔ ${l}`}</span>)}
            <button type="button" className="rc-mini" aria-pressed={withAll} onClick={() => setWithAll(!withAll)}>کل دوره هم نمایش داده شود</button>
          </div>
          <div className="v4-groups" key={`${model}-${metric}`}>
            {clusters.map((c) => (
              <div key={c.cluster}>
                <div className="v4-ghead"><i className="v4-dot" style={cv({ '--c': color(c) })} /><bdi dir="ltr" className="rc-num">C{c.cluster}</bdi>{title(c)}</div>
                {series.map(([s, l, col]) => {
                  const st = c[s];
                  const v = st ? val(st, metric) : 0;
                  return (
                    <div key={s} className="v4-line">
                      <span>{l}</span>
                      <span className="rc-track">
                        {lo < 0 && <span className="rc-grid zero" style={{ right: `${pos(0)}%` }} />}
                        <span className="rc-fill" style={{ ...cv({ '--c': col }), right: `${pos(Math.min(0, v))}%`, width: `${Math.abs(pos(v) - pos(0))}%` }} />
                        {metric === 'PF' && <span className="v4-ref" style={{ right: `${pos(1)}%` }} />}
                      </span>
                      <bdi dir="ltr" className={`rc-num${v < 0 ? ' rc-neg' : ''}`}>{show(st)}</bdi>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="v4-tablewrap">
          <table className="v4-table">
            <thead><tr><th>شاخص</th>{SERIES.map(([s, l]) => <th key={s}>{l}</th>)}</tr></thead>
            <tbody>
              {groups.map((g) => [
                <tr key={g.key} className="sec" style={cv({ '--c': g.c })}><th colSpan={4}>{g.code && <bdi dir="ltr" className="rc-num">{g.code}</bdi>} {g.label}</th></tr>,
                ...METRICS.map((mm) => (
                  <tr key={g.key + mm.k} className={mm.k === metric ? 'cur' : ''}>
                    <td>{mm.fa}</td>
                    {SERIES.map(([s]) => <td key={s}><bdi dir="ltr" className="rc-num">{show(g.d[s], mm)}</bdi></td>)}
                  </tr>
                )),
              ])}
            </tbody>
          </table>
        </div>
      )}
      <div className="v4-bar-row">
        <span className="rc-hint" style={{ flex: '1 1 220px' }}>{m.hint}</span>
        <button type="button" className="rc-toggle" onClick={() => setTable(!table)}>
          {table ? <BarChart3 size={14} /> : <Table2 size={14} />}{table ? 'نمایش نمودار' : 'نمایش جدول کامل'}
        </button>
      </div>
      {model !== 'kmeans_k4' && <div className="rc-hint">{model === 'gmm_optimal' ? 'مدل ترکیبی ابرهای گوسی، با تعداد ابری که بهترین برازش را داشت.' : 'تقسیم‌بندی‌ای که از نظر جدایی خوشه‌ها بهترین نمره را گرفت.'} شمارهٔ خوشه‌ها در این مدل ربطی به چهار خوشهٔ اصلی ندارد.</div>}
    </section>
  );
}
