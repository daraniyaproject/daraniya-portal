import { useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { niceTicks, parseCell, tickLabel, type Cell } from './tableModel';

/* Volume 3 merged charts. Every value shown is the original cell text of the
   report tables; nothing is recomputed except axis ticks. */

const ENGINE = ['var(--rc-cyan)', 'var(--rc-jade)', 'var(--rc-rose-gold)', 'var(--rc-amethyst)'];
const NO_EMOJI = /^[\p{Extended_Pictographic}\u2600-\u27BF\u200D\uFE0F\s]+/u;
const plain = (s: string) => s.replace(NO_EMOJI, '').trim();

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function curve(p: [number, number][]) {
  return p.map(([x, y], i) => {
    if (i === 0) return 'M' + x + ',' + y;
    const [a, b] = p[i - 1];
    const m = (a + x) / 2;
    return 'C' + m + ',' + b + ' ' + m + ',' + y + ' ' + x + ',' + y;
  }).join(' ');
}

function Chips({ options, value, onChange, label }: { options: string[]; value: number; onChange: (v: number) => void; label: string }) {
  return (
    <div className="rc-chips" role="tablist" aria-label={label}>
      {options.map((o, id) => (
        <button key={o} type="button" role="tab" aria-selected={id === value} onClick={() => onChange(id)}>{o}</button>
      ))}
    </div>
  );
}

function Num({ cell }: { cell: Cell }) {
  const neg = cell.value !== null && cell.value < 0;
  return <bdi dir="ltr" className={'rc-num ' + (neg ? 'rc-neg' : '')}>{cell.raw}</bdi>;
}

function yearOf(label: string) {
  return /۲۰۲۵/.test(label) ? 2025 : /۲۰۲۶/.test(label) ? 2026 : 0;
}
function monthOnly(label: string) {
  return label.replace(/۲۰۲۵|۲۰۲۶/g, '').replace(/\s+/g, ' ').trim();
}

// ---------------------------------------------------------------- equity path

const PERIODS = ['کل دوره', 'سال ۲۰۲۵', 'سال ۲۰۲۶'];

export function CombinedEquityChart({ headers, rows, title, table }: {
  headers: string[]; rows: string[][]; title: string; table: ReactNode;
}) {
  const [period, setPeriod] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  const [ref, w] = useWidth();
  const gid = 'ce' + useId().replace(/[^a-zA-Z0-9]/g, '');

  const col = (re: RegExp, fallback: number) => {
    const i = headers.findIndex((h) => re.test(h));
    return i >= 0 ? i : fallback;
  };
  const cMonth = col(/^ماه/, 0);
  const cMon = col(/^بازده ماه/, 1);
  const cCum = col(/تجمعی/, 2);
  const cEq = col(/سرمایه/, 3);
  const cTr = col(/معاملات/, 4);

  const all = rows.map((r) => r.map(parseCell));
  const idx = all.map((_, i) => i).filter((i) => period === 0 || yearOf(all[i][cMonth].raw) === (period === 1 ? 2025 : 2026));
  const n = idx.length;

  const cum = idx.map((i) => all[i][cCum].value ?? 0);
  const mon = idx.map((i) => all[i][cMon].value ?? 0);
  const ct = niceTicks(Math.min(0, ...cum), Math.max(0, ...cum), 4);
  const mt = niceTicks(Math.min(0, ...mon), Math.max(0, ...mon), 3);
  const cLo = ct[0], cHi = ct[ct.length - 1];
  const mLo = mt[0], mHi = mt[mt.length - 1];

  const narrow = w < 560;
  const L = narrow ? 46 : 60, R = narrow ? 14 : 18;
  const H1 = narrow ? 210 : 270, H2 = narrow ? 130 : 160, T = 14, GAP = 26, B = 40;
  const plotW = Math.max(40, w - L - R);
  const slot = plotW / Math.max(1, n);
  const x = (k: number) => L + slot * (k + 0.5);
  const y1 = (v: number) => T + (1 - (v - cLo) / (cHi - cLo)) * (H1 - T - 10);
  const top2 = H1 + GAP;
  const y2 = (v: number) => top2 + (1 - (v - mLo) / (mHi - mLo)) * (H2 - 8);
  const totalH = top2 + H2 + B;
  const color = 'var(--rc-jade)';

  const pts = cum.map((v, k) => [x(k), y1(v)] as [number, number]);
  const d = curve(pts);
  const base = y1(Math.max(cLo, 0));
  const area = n ? d + ' L' + x(n - 1) + ',' + base + ' L' + x(0) + ',' + base + ' Z' : '';
  const labelEvery = narrow ? Math.ceil(n / 6) : n > 14 ? 2 : 1;
  const monthEvery = narrow ? (n > 14 ? 2 : 1) : 1;
  const act = hover ?? (open !== null ? idx.indexOf(open) : null);
  const pick = (cx: number, el: SVGSVGElement) => {
    const px = cx - el.getBoundingClientRect().left;
    return Math.max(0, Math.min(n - 1, Math.floor((px - L) / slot)));
  };
  const bw = Math.max(4, Math.min(26, slot * 0.62));

  const tipRow = open !== null ? all[open] : null;

  return (
    <figure className="rc rc-chart" data-rc-kind="equity-combined" data-rc-title={title} id="vol3-equity-path">
      <figcaption className="rc-head">
        <span className="rc-kind">بازده تجمعی ساده و بازده ماهانه</span>
        <strong>{title}</strong>
      </figcaption>
      {showTable ? <div className="rc-table">{table}</div> : (
        <div className="rc-stack" ref={ref}>
          <Chips label="انتخاب بازهٔ زمانی" options={PERIODS} value={period} onChange={(v) => { setPeriod(v); setOpen(null); setHover(null); }} />
          <div className="rc-legend">
            <span className="rc-leg"><i style={{ background: color }} />بازده تجمعی ساده (بالا)</span>
            <span className="rc-leg"><i style={{ background: 'var(--rc-jade)' }} />بازده ماه مثبت</span>
            <span className="rc-leg"><i style={{ background: 'var(--rc-red)' }} />بازده ماه منفی</span>
          </div>
          <div className="rc-hint">حسابداری ساده و بدون مرکب‌سازی: سرمایهٔ معادل هر ماه = <bdi dir="ltr" className="md-num">$2,000</bdi> + جمع سودهای دلاری ماه‌ها. برای دیدن جزئیات هر ماه، روی آن بزنید.</div>
          {w > 0 && n > 0 && (
            <div style={{ '--c': color } as CSSProperties}>
              <div className="rc-axis-title">بازده تجمعی ساده (درصد)</div>
              <svg width={w} height={totalH} className="rc-svg" style={{ direction: 'ltr' }} role="img" aria-label="بازده تجمعی ساده و بازده ماهانهٔ سبد"
                onPointerMove={(e) => setHover(pick(e.clientX, e.currentTarget))} onPointerLeave={() => setHover(null)}
                onClick={(e) => { const r = idx[pick(e.clientX, e.currentTarget)]; setOpen(open === r ? null : r); }}>
                <defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: color }} stopOpacity="0.5" /><stop offset="1" style={{ stopColor: color }} stopOpacity="0.03" /></linearGradient></defs>
                {ct.map((t) => <g key={'c' + t}><line x1={L} x2={w - R} y1={y1(t)} y2={y1(t)} className="rc-svgl" /><text x={L - 6} y={y1(t) + 4} textAnchor="end" className="rc-svgt">{tickLabel(t, '%')}</text></g>)}
                <path d={area} fill={'url(#' + gid + ')'} />
                <path d={d} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" className="rc-line" />
                {pts.map(([px, py], k) => (
                  <g key={k}>
                    <circle cx={px} cy={py} r={act === k ? 6 : 3.5} className="rc-dot" stroke={color} />
                    {!narrow && k % labelEvery === 0 && <text x={px} y={py - 10} textAnchor="middle" className="rc-svgv">{all[idx[k]][cCum].raw}</text>}
                  </g>
                ))}
                {mt.map((t) => <g key={'m' + t}><line x1={L} x2={w - R} y1={y2(t)} y2={y2(t)} className={'rc-svgl' + (t === 0 ? '' : '')} strokeWidth={t === 0 ? 1.6 : 1} /><text x={L - 6} y={y2(t) + 4} textAnchor="end" className="rc-svgt">{tickLabel(t, '%')}</text></g>)}
                {mon.map((v, k) => {
                  const y0 = y2(0), yv = y2(v);
                  return <rect key={k} x={x(k) - bw / 2} y={Math.min(y0, yv)} width={bw} height={Math.max(1.5, Math.abs(yv - y0))} rx={Math.min(4, bw / 3)}
                    fill={v < 0 ? 'var(--rc-red)' : 'var(--rc-jade)'} opacity={act === null || act === k ? 0.92 : 0.55} />;
                })}
                {act !== null && act >= 0 && <line x1={x(act)} x2={x(act)} y1={T} y2={top2 + H2} stroke="var(--rc-gold)" strokeDasharray="3 3" />}
                {idx.map((r, k) => (k % monthEvery === 0 || k === n - 1) && !(k !== n - 1 && n - 1 - k < monthEvery) ? (
                  <text key={r} x={x(k)} y={top2 + H2 + 18} textAnchor={narrow ? "end" : "middle"} direction="ltr" className="rc-svgx"
                    transform={narrow ? 'rotate(-55 ' + x(k) + ' ' + (top2 + H2 + 18) + ')' : undefined}>
                    {narrow ? monthOnly(all[r][cMonth].raw).replace('*', '') + (yearOf(all[r][cMonth].raw) === 2025 ? ' ۲۵' : ' ۲۶') : monthOnly(all[r][cMonth].raw)}
                  </text>
                ) : null)}
                {!narrow && period === 0 && [2025, 2026].map((yr) => {
                  const ks = idx.map((r, k) => (yearOf(all[r][cMonth].raw) === yr ? k : -1)).filter((k) => k >= 0);
                  if (!ks.length) return null;
                  return <text key={yr} x={(x(ks[0]) + x(ks[ks.length - 1])) / 2} y={totalH - 4} textAnchor="middle" className="rc-svgt">{yr}</text>;
                })}
              </svg>
              <div className="rc-axis-title center">زمان (ماه)</div>
            </div>
          )}
          {tipRow && (
            <div className="rc-tip" role="status" data-equity-tip="true">
              <div className="rc-tip-head">
                <strong>{tipRow[cMonth].raw}</strong>
                <button type="button" aria-label="بستن جزئیات" onClick={() => setOpen(null)}><X size={14} /></button>
              </div>
              <dl>
                <div><dt>بازده تجمعی ساده</dt><dd><Num cell={tipRow[cCum]} /></dd></div>
                <div><dt>بازده ماه</dt><dd><Num cell={tipRow[cMon]} /></dd></div>
                <div><dt>سرمایهٔ معادل روی <bdi dir="ltr">$2,000</bdi></dt><dd><Num cell={tipRow[cEq]} /></dd></div>
                <div><dt>معاملات</dt><dd><Num cell={tipRow[cTr]} /></dd></div>
              </dl>
            </div>
          )}
        </div>
      )}
      <div className="rc-foot">
        <button type="button" className="rc-toggle" aria-pressed={showTable} onClick={() => setShowTable(!showTable)}>
          {showTable ? 'نمایش نمودار' : 'نمایش جدول'}
        </button>
      </div>
    </figure>
  );
}

// ---------------------------------------------------------------- monthly unified

const MODES = ['ستون‌های ۲۴ ماهه سبد', 'نقشهٔ حرارتی موتورها', 'معادل دلاری', 'معاملات'];

export function UnifiedMonthlyChart({ headers, rows, title, tables }: {
  headers: string[]; rows: string[][]; title: string; tables: ReactNode;
}) {
  const [mode, setMode] = useState(0);
  const [year, setYear] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const [own, setOwn] = useState(false);
  const [showTable, setShowTable] = useState(false);
  const all = useMemo(() => rows.map((r) => r.map(parseCell)), [rows]);
  const engCols = [1, 2, 3, 4].filter((c) => c < headers.length);
  const cPort = headers.findIndex((h) => /سبد/.test(h) && !/دلاری|معاملات/.test(h));
  const cUsd = headers.findIndex((h) => /دلاری/.test(h));
  const cTr = headers.findIndex((h) => /معاملات/.test(h));
  const port = cPort >= 0 ? cPort : 5;

  const stats = useMemo(() => {
    const vals = all.map((r) => ({ label: r[0].raw, v: r[port].value ?? 0 }));
    const pos = vals.filter((x) => x.v > 0).length;
    const best = vals.reduce((a, b) => (b.v > a.v ? b : a), vals[0]);
    const worst = vals.reduce((a, b) => (b.v < a.v ? b : a), vals[0]);
    return { pos, total: vals.length, best, worst };
  }, [all, port]);

  const yearRows = all.map((_, r) => r).filter((r) => yearOf(all[r][0].raw) === (year === 0 ? 2025 : 2026));

  const openRow = open !== null ? Number(open.split(':')[0]) : -1;
  const tip = (r: number) => (
    <div className="rc-tip" role="status">
      <div className="rc-tip-head">
        <strong>{all[r][0].raw}</strong>
        <button type="button" aria-label="بستن جزئیات" onClick={() => setOpen(null)}><X size={14} /></button>
      </div>
      <dl>
        {headers.map((h, i) => i === 0 ? null : <div key={i}><dt>{plain(h)}</dt><dd><Num cell={all[r][i]} /></dd></div>)}
      </dl>
    </div>
  );

  const heatCols = [...engCols, port];
  const maxOf = (c: number) => Math.max(1e-9, ...all.map((r) => Math.abs(r[c].value ?? 0)));
  const gmax = Math.max(...heatCols.map(maxOf));

  const bars = (c: number, color: string, signed: boolean) => {
    const vals = all.map((r) => r[c].value ?? 0);
    const ticks = niceTicks(Math.min(0, ...vals), Math.max(0, ...vals), 4);
    const lo = ticks[0], hi = ticks[ticks.length - 1];
    const f = (v: number) => ((v - lo) / (hi - lo)) * 100;
    const unit = all.find((r) => r[c].value !== null)?.[c].unit ?? '';
    const lw = Math.max(...all.map((r) => r[0].raw.length)) * 6.4;
    const vw = Math.max(...all.map((r) => r[c].raw.length)) * 7.2;
    return (
      <>
        <div className="rc-bars compact" style={{ '--lw': lw + 'px', '--vw': vw + 'px' } as CSSProperties}>
          {all.map((r, i) => {
            const v = r[c].value ?? 0;
            const neg = signed && v < 0;
            const left = neg ? f(v) : f(Math.min(0, lo) < 0 ? 0 : lo);
            const width = Math.abs(f(v) - f(0));
            const key = i + ':' + c;
            return (
              <div key={i}>
                <button type="button" className={'rc-bar' + (open === key ? ' on' : '')} onClick={() => setOpen(open === key ? null : key)}>
                  <span className="rc-bar-top"><span className="rc-bar-label">{r[0].raw}</span><Num cell={r[c]} /></span>
                  <span className="rc-track" dir="ltr">
                    {ticks.map((t) => <span key={t} className={'rc-grid' + (t === 0 ? ' zero' : '')} style={{ left: f(t) + '%' }} />)}
                    <span className="rc-fill" style={{ left: left + '%', width: 'max(3px,' + width + '%)', '--c': neg ? 'var(--rc-red)' : color, '--d': Math.min(i, 14) * 30 + 'ms', transformOrigin: neg ? 'right' : 'left' } as CSSProperties} />
                  </span>
                </button>
                {open === key && tip(i)}
              </div>
            );
          })}
          <div className="rc-ticks" dir="ltr">
            {ticks.map((t) => <span key={t} style={{ left: f(t) + '%', transform: 'translateX(-50%)' }}>{tickLabel(t, unit)}</span>)}
          </div>
        </div>
        <div className="rc-axis-title center">{plain(headers[c])}{unit === '%' ? ' (درصد)' : unit === '$' ? ' (دلار)' : ''}</div>
      </>
    );
  };

  return (
    <figure className="rc rc-chart" data-rc-kind="monthly-unified" data-rc-title={title} id="vol3-monthly">
      <figcaption className="rc-head">
        <span className="rc-kind">بازده ماهانهٔ سبد و موتورها · ۲۰۲۵–۲۰۲۶</span>
        <strong>{title}</strong>
      </figcaption>
      {showTable ? <div className="rc-table">{tables}</div> : (
        <div className="rc-stack">
          <Chips label="انتخاب نما" options={MODES} value={mode} onChange={(v) => { setMode(v); setOpen(null); }} />
          <div className="rc-mstats">
            <span>ماه‌های مثبت: <bdi dir="ltr" className="rc-num" style={{ color: 'var(--rc-jade)' }}>{stats.pos}/{stats.total}</bdi></span>
            <span>بهترین ماه: {stats.best.label} (<bdi dir="ltr" className="rc-num">{stats.best.v > 0 ? '+' : ''}{stats.best.v.toFixed(2)}%</bdi>)</span>
            <span>بدترین ماه: {stats.worst.label} (<bdi dir="ltr" className="rc-num rc-neg">{stats.worst.v.toFixed(2)}%</bdi>)</span>
          </div>
          {mode === 1 && <Chips label="انتخاب سال" options={['سال ۲۰۲۵', 'سال ۲۰۲۶']} value={year} onChange={(v) => { setYear(v); setOpen(null); }} />}
          {mode === 0 && bars(port, 'var(--rc-gold)', true)}
          {mode === 2 && cUsd >= 0 && bars(cUsd, 'var(--rc-gold)', true)}
          {mode === 3 && cTr >= 0 && bars(cTr, 'var(--rc-cyan)', false)}
          {mode === 1 && (
            <>
              <div className="rc-heat-scale">
                <div className="rc-legend tight">
                  <span className="rc-leg"><i style={{ background: 'var(--rc-red)' }} />زیان</span>
                  <span className="rc-ramp" aria-hidden="true" />
                  <span className="rc-leg"><i style={{ background: 'var(--rc-jade)' }} />سود</span>
                </div>
                <button type="button" className="rc-mini" aria-pressed={own} onClick={() => setOwn(!own)}>{own ? 'رنگ: مقیاس هر ستون' : 'رنگ: مقیاس مشترک'}</button>
              </div>
              <div className="rc-hint">{own ? 'شدت رنگ هر خانه نسبت به بزرگ‌ترین مقدار همان ستون است.' : 'شدت رنگ با اندازهٔ بازده بیشتر می‌شود؛ همهٔ ستون‌ها یک مقیاس دارند.'} مقادیر به درصد است.</div>
              <div className="rc-heat">
                <div className="rc-heat-row head" style={{ '--n': heatCols.length } as CSSProperties}>
                  <span className="rc-heat-month">ماه</span>
                  {heatCols.map((c) => <span key={c} className="rc-heat-col" style={{ '--c': c === port ? 'var(--rc-gold)' : ENGINE[c - 1] } as CSSProperties}>{plain(headers[c])}</span>)}
                </div>
                {yearRows.map((r, i) => (
                  <div key={r} className="rc-fade" style={{ '--d': i * 30 + 'ms' } as CSSProperties}>
                    <div className="rc-heat-row" style={{ '--n': heatCols.length } as CSSProperties}>
                      <span className="rc-heat-month">{monthOnly(all[r][0].raw)}</span>
                      {heatCols.map((c) => {
                        const cell = all[r][c];
                        const v = cell.value ?? 0;
                        const k = Math.sqrt(Math.abs(v) / (own ? maxOf(c) : gmax));
                        const key = r + ':' + c;
                        return (
                          <button type="button" key={c} aria-label={all[r][0].raw + ' ' + plain(headers[c]) + ' ' + cell.raw}
                            className={'rc-cell' + (open === key ? ' on' : '') + (c === port ? ' total' : '')}
                            style={{ '--c': v < 0 ? 'var(--rc-red)' : 'var(--rc-jade)', '--k': (cell.value === null ? 0 : 14 + k * 56) + '%' } as CSSProperties}
                            onClick={() => setOpen(open === key ? null : key)}>
                            <bdi dir="ltr">{cell.raw}</bdi>
                          </button>
                        );
                      })}
                    </div>
                    {openRow === r && open?.includes(':') && tip(r)}
                  </div>
                ))}
              </div>
              <div className="rc-axis-title center">موتورها و سبد · بازده ماهانه (درصد)</div>
            </>
          )}
          <div className="rc-hint center">برای دیدن همهٔ جزئیات، روی هر مورد بزنید.</div>
        </div>
      )}
      <div className="rc-foot">
        <button type="button" className="rc-toggle" aria-pressed={showTable} onClick={() => setShowTable(!showTable)}>
          {showTable ? 'نمایش نمودار' : 'نمایش جدول'}
        </button>
      </div>
    </figure>
  );
}
