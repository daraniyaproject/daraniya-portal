import { useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Table2, BarChart3, X } from 'lucide-react';
import {
  CHART_KIND_FA, buildModel, engineIndex, niceTicks, returnPeriod, tickLabel,
  type Cell, type Metric, type TableModel,
} from './tableModel';

const ENGINE = ['var(--rc-cyan)', 'var(--rc-jade)', 'var(--rc-rose-gold)', 'var(--rc-amethyst)'];
const SERIES = ['var(--rc-cyan)', 'var(--rc-jade)', 'var(--rc-gold)', 'var(--rc-amethyst)', 'var(--rc-coral)'];
const NO_EMOJI = /^[\p{Extended_Pictographic}\u2600-\u27BF\u200D\uFE0F\s]+/u;
const plain = (s: string) => s.replace(NO_EMOJI, '');
const isLtrText = (s: string) => !/[\u0600-\u06FF]/.test(s);

function Txt({ children }: { children: string }) {
  return isLtrText(children) ? <bdi dir="ltr">{children}</bdi> : <>{children}</>;
}
function Mixed({ text }: { text: string }) {
  return <>{text.split(/([+\-]?\$[\d,.]+k?)/).map((part, i) => (i % 2 ? <bdi key={i} dir="ltr" className="md-num">{part}</bdi> : part))}</>;
}
function Num({ cell, className = '' }: { cell: Cell; className?: string }) {
  const neg = cell.value !== null && cell.value < 0;
  return <bdi dir="ltr" className={'rc-num ' + (neg ? 'rc-neg ' : '') + className}>{cell.raw}</bdi>;
}

function splitLabel(s: string): [string, string] {
  const m = /^(.*?)\s*\((.*)\)\s*$/.exec(s);
  return m && m[1] ? [m[1], m[2]] : [s, ''];
}

function colorFor(model: TableModel, r: number, fallback: string) {
  const label = model.rows[r][model.groupCol >= 0 ? model.groupCol : model.catCol]?.raw ?? '';
  const e = engineIndex(label);
  return e >= 0 ? ENGINE[e] : fallback;
}

function Legend({ items }: { items: { label: string; color: string; off?: boolean; onClick?: () => void }[] }) {
  return (
    <div className="rc-legend">
      {items.map((it) => {
        const body = <><i style={{ background: it.color }} /><span><Mixed text={it.label} /></span></>;
        return it.onClick ? (
          <button key={it.label} type="button" aria-pressed={!it.off} className={it.off ? 'off' : ''} onClick={it.onClick}>{body}</button>
        ) : <span key={it.label} className="rc-leg">{body}</span>;
      })}
    </div>
  );
}

function Chips({ options, value, onChange, label }: { options: { id: number; label: string }[]; value: number; onChange: (v: number) => void; label: string }) {
  return (
    <div className="rc-chips" role="tablist" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" role="tab" aria-selected={o.id === value} onClick={() => onChange(o.id)}>{o.label}</button>
      ))}
    </div>
  );
}

function Tooltip({ model, r, focus, onClose }: { model: TableModel; r: number; focus?: number; onClose: () => void }) {
  const row = model.rows[r];
  return (
    <div className="rc-tip" role="status">
      <div className="rc-tip-head">
        <strong>{model.catCol >= 0 ? <Txt>{row[model.catCol].raw}</Txt> : model.title}</strong>
        <button type="button" aria-label="بستن جزئیات" onClick={(e) => { e.stopPropagation(); onClose(); }}><X size={14} /></button>
      </div>
      <dl>
        {model.headers.map((h, i) => i === model.catCol ? null : (
          <div key={i} className={i === focus ? 'focus' : ''}>
            <dt>{model.metrics.find((m) => m.col === i)?.name ?? h}</dt>
            <dd>{row[i].value !== null ? <Num cell={row[i]} /> : <Txt>{row[i].raw}</Txt>}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

// ---------- Horizontal bars ----------

interface BarItem { key: string; r: number; label: string; sub?: string; more?: { name: string; cell: Cell }[]; cell: Cell; color: string; col: number }

function BarPlot({ model, items, metric, axis, open, setOpen, groupHead, compact }: {
  model: TableModel; items: BarItem[]; metric: Metric; axis?: string;
  open: string | null; setOpen: (k: string | null) => void; groupHead?: (it: BarItem, i: number) => ReactNode; compact?: boolean;
}) {
  const vals = items.map((i) => i.cell.value ?? 0);
  const ticks = niceTicks(Math.min(0, ...vals), Math.max(0, ...vals), compact ? 2 : 4);
  const lo = ticks[0], hi = ticks[ticks.length - 1];
  const pos = (v: number) => ((v - lo) / (hi - lo)) * 100;
  const zero = pos(0);
  const lw = Math.min(96, Math.max(52, Math.ceil(Math.max(...items.map((i) => i.label.length * (isLtrText(i.label) ? 6.6 : 6.4))) + 6)));
  const vw = Math.ceil(Math.max(...items.map((i) => i.cell.raw.length)) * 6.8 + 2);
  return (
    <div className={'rc-bars' + (compact ? ' compact' : '')} style={{ '--lw': lw + 'px', '--vw': vw + 'px' } as CSSProperties}>
      {model.catCol >= 0 && <div className="rc-axis-title">{groupHead ? (model.groupCol >= 0 ? model.headers[model.groupCol] + ' و ' + model.headers[model.catCol] : model.headers[model.catCol] + ' و دورهٔ زمانی') : model.headers[model.catCol]}</div>}
      <div className="rc-barlist">
        {items.map((it, i) => {
          const v = it.cell.value ?? 0;
          const w = Math.abs(pos(v) - zero);
          const style = { left: Math.min(pos(v), zero) + '%', width: 'max(3px,' + w + '%)', '--c': v < 0 ? 'var(--rc-red)' : it.color, '--d': Math.min(i, 14) * 35 + 'ms', transformOrigin: v < 0 ? 'right' : 'left' } as CSSProperties;
          return (
            <div key={it.key}>
              {groupHead?.(it, i)}
              <button type="button" className={'rc-bar' + (open === it.key ? ' on' : '')} aria-expanded={open === it.key} onClick={() => setOpen(open === it.key ? null : it.key)}>
                <span className="rc-bar-top">
                  <span className="rc-bar-label"><Txt>{it.label}</Txt>{it.sub && <small><Mixed text={it.sub} /></small>}
                  {it.more && <small className="rc-more">{it.more.map((x) => <span key={x.name}>{x.name} <bdi dir="ltr" className="md-num">{x.cell.raw}</bdi></span>)}</small>}</span>
                  <Num cell={it.cell} />
                </span>
                <span className="rc-track" dir="ltr">
                  {ticks.map((t) => <span key={t} className={'rc-grid' + (t === 0 ? ' zero' : '')} style={{ left: pos(t) + '%' }} />)}
                  {it.cell.value !== null && <span className="rc-fill" style={style} />}
                </span>
              </button>
              {open === it.key && <Tooltip model={model} r={it.r} focus={it.col} onClose={() => setOpen(null)} />}
            </div>
          );
        })}
      </div>
      <div className="rc-ticks" dir="ltr">
        {ticks.map((t, i) => (
          <span key={t} style={{ left: pos(t) + '%', transform: i === 0 ? 'none' : i === ticks.length - 1 ? 'translateX(-100%)' : 'translateX(-50%)' }}>{tickLabel(t, metric.unit)}</span>
        ))}
      </div>
      <div className="rc-axis-title center"><Mixed text={axis ?? metric.axis} /></div>
    </div>
  );
}

function rowItem(model: TableModel, r: number, m: Metric, fallback: string): BarItem {
  const row = model.rows[r];
  const [label, inner] = splitLabel(row[model.catCol].raw);
  const sub = [inner, ...model.subCols.map((c) => row[c].raw)].filter(Boolean).join(' · ');
  return { key: r + ':' + m.col, r, label, sub: sub || undefined, cell: row[m.col], col: m.col, color: colorFor(model, r, fallback) };
}

function seriesLegend(model: TableModel, items: BarItem[], m: Metric) {
  const src = model.groupCol >= 0 ? model.groupCol : model.catCol;
  const seen = new Map<number, string>();
  for (const it of items) {
    const label = model.rows[it.r][src].raw;
    const e = engineIndex(label);
    if (e >= 0 && !seen.has(e)) seen.set(e, plain(splitLabel(label)[0]));
  }
  const hasNeg = items.some((i) => (i.cell.value ?? 0) < 0);
  const out: { label: string; color: string }[] = seen.size
    ? [...seen].map(([e, label]) => ({ label, color: ENGINE[e] }))
    : [{ label: hasNeg ? m.name + ' · مثبت' : m.name + (items.every((i) => i.cell.signed) ? ' · مثبت' : ''), color: items.find((i) => (i.cell.value ?? 0) >= 0)?.color ?? items[0]?.color ?? SERIES[0] }];
  if (hasNeg) out.push({ label: 'مقدار منفی', color: 'var(--rc-red)' });
  return out;
}

function metricColor(m: Metric) {
  const n = m.name.replace(/[\u064B-\u065F]/g, '');
  if (/افت/.test(n)) return 'var(--rc-coral)';
  if (/ضریب/.test(n)) return 'var(--rc-gold)';
  if (/لبه/.test(n)) return 'var(--rc-amethyst)';
  if (/بازده/.test(n)) return 'var(--rc-jade)';
  return 'var(--rc-cyan)';
}

function BarsChart({ model }: { model: TableModel }) {
  const [sel, setSel] = useState(model.primary);
  const [grp, setGrp] = useState(-1);
  const [open, setOpen] = useState<string | null>(null);
  const groups = model.groupCol >= 0 ? [...new Set(model.rows.map((r) => r[model.groupCol].raw))] : [];
  const m = model.metrics[sel];
  // Two companion figures from the same row sit under the main metric.
  const extras = model.rows.length <= 6 && sel === model.primary
    ? [/^سود/, /ضریب/].map((re) => model.metrics.findIndex((x, i) => i !== sel && re.test(x.name))).filter((i) => i >= 0)
    : [];
  const items = model.rows
    .map((_, r) => r)
    .filter((r) => grp < 0 || model.rows[r][model.groupCol].raw === groups[grp])
    .map((r) => {
      const it = rowItem(model, r, m, metricColor(m));
      if (extras.length) it.more = [...new Set(extras)].map((e) => ({ name: model.metrics[e].name, cell: model.rows[r][model.metrics[e].col] }));
      return it;
    });
  const order = [model.primary, ...model.metrics.map((_, i) => i).filter((i) => i !== model.primary)];
  return (
    <>
      {order.length > 1 && <Chips label="انتخاب شاخص" options={order.map((id) => ({ id, label: model.metrics[id].name }))} value={sel} onChange={(v) => { setSel(v); setOpen(null); }} />}
      {groups.length > 1 && <Chips label={'فیلتر ' + model.headers[model.groupCol]} options={[{ id: -1, label: 'همه' }, ...groups.map((g, id) => ({ id, label: g }))]} value={grp} onChange={(v) => { setGrp(v); setOpen(null); }} />}
      <Legend items={seriesLegend(model, items, m)} />
      <BarPlot key={sel + ':' + grp} model={model} metric={m} compact={items.length > 8} items={items} open={open} setOpen={setOpen}
        groupHead={model.groupCol >= 0 && grp < 0 ? (it, i) => {
          const g = model.rows[it.r][model.groupCol].raw;
          return i === 0 || model.rows[items[i - 1].r][model.groupCol].raw !== g
            ? <div className="rc-group" style={{ '--c': it.color } as CSSProperties}>{g}</div> : null;
        } : undefined} />
    </>
  );
}

function GroupedChart({ model }: { model: TableModel }) {
  const others = model.metrics.map((m, id) => ({ id, label: m.name })).filter((o) => !model.groupMetrics.includes(o.id));
  const [sel, setSel] = useState(-1);
  const [hidden, setHidden] = useState<number[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const rows = model.rows.map((_, r) => r).filter((r) => !hidden.includes(r));
  const col = (r: number) => colorFor(model, r, SERIES[r % SERIES.length]);
  const items: BarItem[] = sel === -1
    ? rows.flatMap((r) => model.groupMetrics.map((mi) => {
        const m = model.metrics[mi];
        return { key: r + ':' + m.col, r, label: returnPeriod(m.name), cell: model.rows[r][m.col], col: m.col, color: col(r) };
      }))
    : rows.map((r) => rowItem(model, r, model.metrics[sel], col(r)));
  const m0 = model.metrics[sel === -1 ? model.groupMetrics[0] : sel];
  const toggle = (r: number) => { setOpen(null); setHidden((h) => h.includes(r) ? h.filter((x) => x !== r) : h.length + 1 < model.rows.length ? [...h, r] : h); };
  return (
    <>
      <Chips label="انتخاب شاخص" options={[{ id: -1, label: 'بازده در همهٔ دوره‌ها' }, ...others]} value={sel} onChange={(v) => { setSel(v); setOpen(null); }} />
      <div className="rc-hint">با زدن روی هر نام در راهنما می‌توانید آن را پنهان یا آشکار کنید.</div>
      <Legend items={[
        ...model.rows.map((row, r) => ({ label: plain(splitLabel(row[model.catCol].raw)[0]), color: col(r), off: hidden.includes(r), onClick: () => toggle(r) })),
        ...(items.some((i) => (i.cell.value ?? 0) < 0) ? [{ label: 'مقدار منفی', color: 'var(--rc-red)' }] : []),
      ]} />
      <BarPlot key={sel + ':' + hidden.join()} model={model} items={items} metric={m0} compact={sel === -1}
        axis={sel === -1 ? 'بازده (درصد)' : undefined} open={open} setOpen={setOpen}
        groupHead={sel === -1 ? (it, i) => {
          if (i > 0 && items[i - 1].r === it.r) return null;
          const [name, inner] = splitLabel(model.rows[it.r][model.catCol].raw);
          const sub = [inner, ...model.subCols.map((c) => model.rows[it.r][c].raw)].filter(Boolean).join(' · ');
          return <div className="rc-group" style={{ '--c': it.color } as CSSProperties}><span>{name}</span>{sub && <small>{sub}</small>}</div>;
        } : undefined} />
    </>
  );
}

// ---------- Year paging for long monthly tables ----------

function useYears(model: TableModel) {
  const yearOf = (r: number) => /((?:1[34]|20)\d\d|[۱۲][۰-۹]{3})/.exec(model.rows[r][model.catCol].raw)?.[1] ?? '';
  const years = [...new Set(model.rows.map((_, r) => yearOf(r)))];
  const paged = model.rows.length > 13 && years.length > 1 && !years.includes('');
  const [yi, setYi] = useState(years.length - 1);
  const rows = model.rows.map((_, r) => r).filter((r) => !paged || yearOf(r) === years[yi]);
  return { paged, years, yi, setYi, rows };
}

// ---------- Heatmap ----------

function HeatChart({ model }: { model: TableModel }) {
  const { paged, years, yi, setYi, rows } = useYears(model);
  const [sel, setSel] = useState(-1);
  const [open, setOpen] = useState<string | null>(null);
  const [own, setOwn] = useState(false);
  const cols = model.groupMetrics.map((i) => model.metrics[i]);
  const extra = model.metrics.map((m, id) => ({ id, label: m.name })).filter((o) => !model.groupMetrics.includes(o.id));
  const maxOf = (c: number) => Math.max(1e-9, ...model.rows.map((r) => Math.abs(r[c].value ?? 0)));
  const gmax = Math.max(...cols.map((m) => maxOf(m.col)));
  const maxes = cols.map((m) => (own ? maxOf(m.col) : gmax));
  const openRow = open !== null && sel === -1 ? Number(open.split(':')[0]) : -1;
  const unit = cols[0].unit;
  return (
    <>
      {paged && <Chips label="انتخاب سال" options={years.map((y, id) => ({ id, label: 'سال ' + y }))} value={yi} onChange={(v) => { setYi(v); setOpen(null); }} />}
      {extra.length > 0 && <Chips label="انتخاب نما" options={[{ id: -1, label: 'نقشهٔ حرارتی' }, ...extra]} value={sel} onChange={(v) => { setSel(v); setOpen(null); }} />}
      {sel === -1 ? (
        <>
          <div className="rc-heat-scale">
            <div className="rc-legend tight">
              <span className="rc-leg"><i style={{ background: 'var(--rc-red)' }} />زیان</span>
              <span className="rc-ramp" aria-hidden="true" />
              <span className="rc-leg"><i style={{ background: 'var(--rc-jade)' }} />سود</span>
            </div>
            <button type="button" className="rc-mini" aria-pressed={own} onClick={() => setOwn(!own)}>{own ? 'رنگ: مقیاس هر ستون' : 'رنگ: مقیاس مشترک'}</button>
          </div>
          <div className="rc-hint">{own ? 'شدت رنگ هر خانه نسبت به بزرگ‌ترین مقدار همان ستون است.' : 'شدت رنگ با اندازهٔ بازده بیشتر می‌شود؛ همهٔ ستون‌ها یک مقیاس دارند.'}{unit === '%' ? ' مقادیر به درصد است.' : ''}</div>
          <div className="rc-axis-title">{model.headers[model.catCol]}</div>
          <div className="rc-heat" key={yi} style={{ '--n': cols.length } as CSSProperties}>
            <div className="rc-heat-row head">
              <span className="rc-heat-month">ماه</span>
              {cols.map((m) => {
                const e = engineIndex(m.name);
                return <span key={m.col} className="rc-heat-col" style={{ '--c': e >= 0 ? ENGINE[e] : 'var(--rc-gold)' } as CSSProperties}>{plain(m.name)}</span>;
              })}
            </div>
            {rows.map((r, i) => (
              <div key={r} className="rc-fade" style={{ '--d': i * 30 + 'ms' } as CSSProperties}>
                <div className="rc-heat-row">
                  <span className="rc-heat-month">{paged ? model.rows[r][model.catCol].raw.replace(years[yi], '').replace(/\s+\*/, '*') : model.rows[r][model.catCol].raw}</span>
                  {cols.map((m, ci) => {
                    const c = model.rows[r][m.col];
                    const v = c.value ?? 0;
                    const k = Math.sqrt(Math.abs(v) / maxes[ci]);
                    const key = r + ':' + m.col;
                    return (
                      <button type="button" key={m.col} aria-label={model.rows[r][model.catCol].raw + ' ' + plain(m.name) + ' ' + c.raw}
                        className={'rc-cell' + (open === key ? ' on' : '') + (ci === cols.length - 1 && /سبد/.test(m.name) ? ' total' : '')}
                        style={{ '--c': v < 0 ? 'var(--rc-red)' : 'var(--rc-jade)', '--k': (c.value === null ? 0 : 14 + k * 56) + '%' } as CSSProperties}
                        onClick={() => setOpen(open === key ? null : key)}>
                        <bdi dir="ltr">{c.raw}</bdi>
                      </button>
                    );
                  })}
                </div>
                {openRow === r && <Tooltip model={model} r={r} focus={Number(open!.split(':')[1])} onClose={() => setOpen(null)} />}
              </div>
            ))}
          </div>
          <div className="rc-axis-title center">{unit === '%' ? 'موتورها و سبد · بازده ماهانه (درصد)' : 'ستون‌ها'}</div>
        </>
      ) : (
        <>
          <Legend items={seriesLegend(model, rows.map((r) => rowItem(model, r, model.metrics[sel], 'var(--rc-gold)')), model.metrics[sel])} />
          <BarPlot key={sel + ':' + yi} compact model={model} metric={model.metrics[sel]} items={rows.map((r) => rowItem(model, r, model.metrics[sel], 'var(--rc-gold)'))} open={open} setOpen={setOpen} />
        </>
      )}
    </>
  );
}

// ---------- Area / line ----------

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

/** Smooth path that never overshoots the data points. */
function curve(p: [number, number][], vertical: boolean) {
  return p.map(([x, y], i) => {
    if (i === 0) return 'M' + x + ',' + y;
    const [a, b] = p[i - 1];
    if (vertical) { const m = (b + y) / 2; return 'C' + a + ',' + m + ' ' + x + ',' + m + ' ' + x + ',' + y; }
    const m = (a + x) / 2;
    return 'C' + m + ',' + b + ' ' + m + ',' + y + ' ' + x + ',' + y;
  }).join(' ');
}

function AreaChart({ model }: { model: TableModel }) {
  const [sel, setSel] = useState(model.primary);
  const [open, setOpen] = useState<string | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [ref, w] = useWidth();
  const gid = 'g' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const m = model.metrics[sel];
  const yrs = useYears(model);
  const cumulative = /تجمعی|سرمایه|cumulative|equity/i.test(m.name);
  const all = model.rows.map((_, r) => r);
  const maxLen = Math.max(...model.rows.map((r) => r[m.col].raw.length));
  const labelW = maxLen * 6.9 + 10;
  const wide = w >= 560 && w - 70 >= model.rows.length * Math.max(labelW, 46);
  // On wide screens a full-length overview sits above the labelled view.
  const rows = yrs.rows;
  const color = m.unit === '$' ? 'var(--rc-gold)' : cumulative ? 'var(--rc-jade)' : 'var(--rc-cyan)';
  const valsOf = (rs: number[]) => rs.map((r) => model.rows[r][m.col].value ?? 0);

  if (!cumulative) {
    const items = rows.map((r) => rowItem(model, r, m, color));
    return (
      <div ref={ref} className="rc-stack">
        {picker()}
        {yrs.paged && <Chips label="انتخاب سال" options={yrs.years.map((y, id) => ({ id, label: 'سال ' + y }))} value={yrs.yi} onChange={(v) => { yrs.setYi(v); setOpen(null); }} />}
        <Legend items={seriesLegend(model, items, m)} />
        <BarPlot key={sel + ':' + yrs.yi} compact model={model} items={items} metric={m} open={open} setOpen={setOpen} />
      </div>
    );
  }

  function picker() {
    return model.metrics.length > 1 ? (
      <Chips label="انتخاب شاخص" options={[model.primary, ...model.metrics.map((_, i) => i).filter((i) => i !== model.primary)].map((id) => ({ id, label: model.metrics[id].name.replace(/\s*روی\s*\$[\d,]+/, '') }))} value={sel} onChange={(v) => { setSel(v); setOpen(null); }} />
    ) : null;
  }

  const vals = valsOf(all);
  const ticks = niceTicks(Math.min(0, ...vals), Math.max(0, ...vals), 4);
  const lo = ticks[0], hi = ticks[ticks.length - 1];
  const f = (v: number) => (v - lo) / (hi - lo);
  const showOverview = w >= 560;

  let overview: ReactNode = null;
  if (showOverview) {
    const H = 300, L = 62, R = wide ? labelW / 2 : 16, T = wide ? 30 : 14, B = 34;
    const x = (i: number) => L + (wide ? labelW / 2 : 0) * 0 + (i / Math.max(1, all.length - 1)) * (w - L - R);
    const y = (v: number) => T + (1 - f(v)) * (H - T - B);
    const pts = vals.map((v, i) => [x(i), y(v)] as [number, number]);
    const d = curve(pts, false);
    const area = d + ' L' + x(all.length - 1) + ',' + y(0) + ' L' + x(0) + ',' + y(0) + ' Z';
    const every = wide ? 1 : Math.ceil(all.length / 6);
    const pick = (cx: number, el: SVGSVGElement) => {
      const px = cx - el.getBoundingClientRect().left;
      return Math.max(0, Math.min(all.length - 1, Math.round(((px - L) / (w - L - R)) * (all.length - 1))));
    };
    const act = hover;
    overview = (
      <div style={{ '--c': color } as CSSProperties}>
        <div className="rc-axis-title"><Mixed text={m.axis} /></div>
        <svg width={w} height={H} className="rc-svg" style={{ direction: 'ltr' }} onPointerMove={(e) => setHover(pick(e.clientX, e.currentTarget))} onPointerLeave={() => setHover(null)} onClick={(e) => setOpen('a' + pick(e.clientX, e.currentTarget))}>
          <defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: color }} stopOpacity="0.5" /><stop offset="1" style={{ stopColor: color }} stopOpacity="0.03" /></linearGradient></defs>
          {ticks.map((t) => <g key={t}><line x1={L} x2={w - 10} y1={y(t)} y2={y(t)} className="rc-svgl" /><text x={L - 8} y={y(t) + 4} textAnchor="end" className="rc-svgt">{tickLabel(t, m.unit)}</text></g>)}
          <path d={area} transform="translate(0,5)" fill={color} opacity="0.14" />
          <path d={area} fill={'url(#' + gid + ')'} />
          <path d={d} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" className="rc-line" />
          <path d={d} fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="1" transform="translate(0,-1)" />
          {act !== null && <line x1={x(act)} x2={x(act)} y1={T} y2={H - B} stroke={color} strokeDasharray="3 3" />}
          {pts.map(([px, py], i) => (
            <g key={i}>
              <circle cx={px} cy={py} r={act === i ? 6 : 3.5} className="rc-dot" stroke={color} />
              {wide && <text x={px} y={py - 12} textAnchor="middle" className="rc-svgv">{model.rows[i][m.col].raw}</text>}
              {(i % every === 0) && <text x={px} y={H - 12} textAnchor="middle" direction="rtl" className="rc-svgx">{model.rows[i][model.catCol].raw}</text>}
            </g>
          ))}
        </svg>
        <div className="rc-axis-title center">زمان ({model.headers[model.catCol]})</div>
        {act !== null && <div className="rc-hover"><span>{model.rows[act][model.catCol].raw}</span><Num cell={model.rows[act][m.col]} /></div>}
        {open?.startsWith('a') && <Tooltip model={model} r={Number(open.slice(1))} focus={m.col} onClose={() => setOpen(null)} />}
      </div>
    );
  }

  // Vertical timeline: each point keeps its own row and exact label.
  const RH = 30, sideW = 74, valW = Math.ceil(labelW) + 4;
  const pw = Math.max(80, w - sideW - valW);
  const px = (v: number) => 8 + f(v) * (pw - 18);
  const vvals = valsOf(rows);
  const vp = vvals.map((v, i) => [px(v), i * RH + RH / 2] as [number, number]);
  const vd = curve(vp, true);
  const varea = vp.length ? vd + ' L' + px(0) + ',' + vp[vp.length - 1][1] + ' L' + px(0) + ',' + vp[0][1] + ' Z' : '';
  const vticks = pw < 200 && ticks.length > 4 ? ticks.filter((_, i) => i % 2 === 0) : ticks;

  return (
    <div ref={ref} className="rc-stack">
      {picker()}
      <Legend items={[{ label: m.name, color }]} />
      {overview}
      {!wide && w > 0 && (
        <>
          {yrs.paged && <Chips label="انتخاب سال" options={yrs.years.map((y, id) => ({ id, label: 'سال ' + y }))} value={yrs.yi} onChange={(v) => { yrs.setYi(v); setOpen(null); }} />}
          <div key={sel + ':' + yrs.yi} className="rc-fade" style={{ '--c': color } as CSSProperties}>
            <div className="rc-vhead" dir="ltr" style={{ gridTemplateColumns: valW + 'px ' + pw + 'px ' + sideW + 'px' }}>
              <span dir="rtl">مقدار</span>
              <span dir="rtl">{m.name.length < 16 ? m.name : 'روند'}</span>
              <span dir="rtl">{model.headers[model.catCol]} ↓</span>
            </div>
            <div className="rc-vplot" dir="ltr" style={{ height: rows.length * RH }}>
              <svg width={pw} height={rows.length * RH} style={{ left: valW }} className="rc-vsvg">
                <defs><linearGradient id={gid + 'v'} x1="1" y1="0" x2="0" y2="0"><stop offset="0" style={{ stopColor: color }} stopOpacity="0.5" /><stop offset="1" style={{ stopColor: color }} stopOpacity="0.04" /></linearGradient></defs>
                {vticks.map((t) => <line key={t} x1={px(t)} x2={px(t)} y1={0} y2={rows.length * RH} className="rc-svgl" />)}
                <path d={varea} transform="translate(4,4)" fill={color} opacity="0.14" />
                <path d={varea} fill={'url(#' + gid + 'v)'} />
                <path d={vd} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" className="rc-line" />
                <path d={vd} fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="1" transform="translate(-1,0)" />
                {vp.map(([a, b], i) => <g key={i}><line x1={0} x2={a - 6} y1={b} y2={b} className="rc-svgl soft" /><circle cx={a} cy={b} r={open === 'v' + rows[i] ? 6.5 : 4.5} className="rc-dot" stroke={color} /></g>)}
              </svg>
              {rows.map((r) => (
                <button key={r} type="button" className={'rc-vrow' + (open === 'v' + r ? ' on' : '')} style={{ height: RH, gridTemplateColumns: valW + 'px ' + pw + 'px ' + sideW + 'px' }} onClick={() => setOpen(open === 'v' + r ? null : 'v' + r)}>
                  <Num cell={model.rows[r][m.col]} />
                  <span />
                  <span dir="rtl" className="rc-vmonth">{yrs.paged ? model.rows[r][model.catCol].raw.replace(yrs.years[yrs.yi], '').replace(/\s+\*/, '*') : model.rows[r][model.catCol].raw}</span>
                </button>
              ))}
            </div>
            <div className="rc-ticks" dir="ltr" style={{ marginLeft: valW, width: pw }}>
              {vticks.map((t) => <span key={t} style={{ left: px(t), transform: 'translateX(-50%)' }}>{tickLabel(t, m.unit)}</span>)}
            </div>
            <div className="rc-axis-title center"><Mixed text={m.axis} /></div>
            {open?.startsWith('v') && <Tooltip model={model} r={Number(open.slice(1))} focus={m.col} onClose={() => setOpen(null)} />}
          </div>
        </>
      )}
    </div>
  );
}

// ---------- KPI tiles & cards ----------

function KpiChart({ model }: { model: TableModel }) {
  const [open, setOpen] = useState<number | null>(null);
  const tiles = model.rows.flatMap((row, r) => model.metrics.map((m, i) => ({ r, m, cell: row[m.col], color: SERIES[i % 5] })));
  return (
    <>
      <div className="rc-kpis">
        {tiles.map((t) => (
          <button type="button" key={t.r + ':' + t.m.col} className="rc-kpi" style={{ '--c': t.color } as CSSProperties} onClick={() => setOpen(open === t.r ? null : t.r)}>
            <span>{model.catCol >= 0 && model.rows.length > 1 ? model.rows[t.r][model.catCol].raw + ' · ' : ''}{t.m.name}</span>
            <Num cell={t.cell} />
          </button>
        ))}
      </div>
      {open !== null && <Tooltip model={model} r={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function Cards({ model, cells }: { model: TableModel; cells: ReactNode[][] }) {
  return (
    <div className="rc-cards" data-rc-kind="cards" data-rc-title={model.title}>
      {cells.map((row, r) => (
        <div key={r} className="rc rc-card" style={{ '--c': SERIES[r % 4] } as CSSProperties}>
          <div><div className="rc-card-label">{model.headers[0]}</div><div className="rc-card-title">{row[0]}</div></div>
          {row.slice(1).map((c, i) => (
            <div key={i}><div className="rc-card-label">{model.headers[i + 1]}</div><div>{c}</div></div>
          ))}
        </div>
      ))}
    </div>
  );
}

export interface TablePeriod { label: string; headers: string[]; rows: string[][]; table: ReactNode }

export function TableChart({ headers, rows, title, note, cells, table, periods }: {
  headers: string[]; rows: string[][]; title: string; note: string; cells: ReactNode[][]; table: ReactNode;
  /** Same chart over several periods: one period switch, shared metric choice. */
  periods?: TablePeriod[];
}) {
  const [pi, setPi] = useState(0);
  const cur = periods && periods.length > 1 ? periods[Math.min(pi, periods.length - 1)] : null;
  const H = cur ? cur.headers : headers;
  const R = cur ? cur.rows : rows;
  const T = cur ? cur.table : table;
  const model = useMemo(() => buildModel(H, R, plain(title), note), [H, R, title, note]);
  const [showTable, setShowTable] = useState(false);
  if (model.kind === 'cards') return <Cards model={model} cells={cells} />;
  const Body = { kpi: KpiChart, area: AreaChart, heatmap: HeatChart, grouped: GroupedChart, bars: BarsChart }[model.kind];
  return (
    <figure className="rc rc-chart" data-rc-kind={model.kind} data-rc-title={model.title + (note ? ' — ' + note : '')} data-rc-period={cur ? cur.label : undefined}>
      <figcaption className="rc-head">
        <span className="rc-kind">{CHART_KIND_FA[model.kind]}</span>
        <strong><Mixed text={note ? model.title + ' · ' + note : model.title} /></strong>
      </figcaption>
      {periods && periods.length > 1 && (
        <div className="rc-chips" role="tablist" aria-label="انتخاب بازهٔ زمانی">
          {periods.map((p, i) => (
            <button key={p.label} type="button" role="tab" aria-selected={i === pi} onClick={() => setPi(i)}>{p.label}</button>
          ))}
        </div>
      )}
      {showTable ? <div className="rc-table">{T}</div> : (
        <>
          <div className="rc-stack"><Body model={model} /></div>
          {model.kind !== 'kpi' && <div className="rc-hint center">برای دیدن همهٔ جزئیات، روی هر مورد بزنید.</div>}
        </>
      )}
      <div className="rc-foot">
        <button type="button" className="rc-toggle" aria-pressed={showTable} onClick={() => setShowTable(!showTable)}>
          {showTable ? <BarChart3 size={14} /> : <Table2 size={14} />}
          {showTable ? 'نمایش نمودار' : 'نمایش جدول'}
        </button>
      </div>
    </figure>
  );
}
