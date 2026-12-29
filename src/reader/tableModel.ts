// Turns a Markdown table into a chart plan. Only the table's own values are
// used, and every label shown is the cell's original text.

export type Unit = '%' | '$' | 'R' | 'x' | '';

export interface Cell {
  raw: string;
  value: number | null;
  unit: Unit;
  signed: boolean;
}

export interface Metric {
  col: number;
  name: string;
  axis: string;
  unit: Unit;
}

export type ChartKind = 'kpi' | 'area' | 'heatmap' | 'grouped' | 'bars' | 'cards';

export interface TableModel {
  kind: ChartKind;
  title: string;
  note: string;
  headers: string[];
  rows: Cell[][];
  metrics: Metric[];
  catCol: number;
  groupCol: number;
  subCols: number[];
  primary: number; // index into metrics
  groupMetrics: number[]; // indices into metrics sharing one scale
}

export const CHART_KIND_FA: Record<ChartKind, string> = {
  kpi: 'کاشی‌های شاخص',
  area: 'نمودار ناحیه‌ای زمان',
  heatmap: 'نقشهٔ حرارتی ماه‌به‌ماه',
  grouped: 'نمودار میله‌ای گروهی',
  bars: 'نمودار میله‌ای افقی',
  cards: 'کارت‌های توضیحی',
};

export function normalizeDigits(s: string): string {
  return s
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/٫/g, '.')
    .replace(/٬/g, ',')
    .replace(/٪/g, '%')
    .replace(/[−–]/g, '-')
    .replace(/[\u200e\u200f\u2066-\u2069]/g, '');
}

export function parseCell(input: string): Cell {
  const raw = input.replace(/\s+/g, ' ').trim();
  let s = normalizeDigits(raw).replace(/\s+/g, '').replace(/\*+$/, '');
  let unit: Unit = '';
  const dollar = /دلار$/.test(s);
  if (dollar) s = s.replace(/دلار$/, '');
  const m = /^([+-]?)(\$?)([+-]?)((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)(%|R|r|x|×)?$/.exec(s);
  if (!m || (m[1] && m[3])) return { raw, value: null, unit: '', signed: false };
  const sign = m[1] || m[3];
  const suf = m[5] ?? '';
  if (m[2] || dollar) unit = '$';
  else if (suf === '%') unit = '%';
  else if (suf === 'R' || suf === 'r') unit = 'R';
  else if (suf) unit = 'x';
  const v = Number(m[4].replace(/,/g, ''));
  return { raw, value: sign === '-' ? -v : v, unit, signed: sign !== '' };
}

const strip = (s: string) => s.replace(/[\u064B-\u065F]/g, '');

export function metricName(header: string): string {
  const h = header.trim();
  if (/^PF$/i.test(h)) return 'ضریب سود';
  if (/^PF\s/i.test(h)) return 'ضریب سود ' + h.replace(/^PF\s*/i, '');
  if (/^Max\s?DD$/i.test(h)) return 'بیشترین افت';
  if (/^Ret\s?\/\s?DD$/i.test(h)) return 'نسبت بازده به افت';
  if (/^Win ?Rate$/i.test(h)) return 'نرخ برد';
  const cleaned = h.replace(/\s*\(\s*(Edge|PF|\$2k|\$2,000|Max ?DD|Win Rate|R|%|\$)\s*\)/gi, '').trim();
  return cleaned || h;
}

function axisName(name: string, unit: Unit): string {
  const n = strip(name);
  if (unit === '%' && /بازده/.test(n)) return n + ' (درصد)';
  if (unit === '%') return n + ' (درصد)';
  if (unit === '$' && !/دلار/.test(n)) return n + ' (دلار)';
  if (unit === 'R') return n + ' (واحد ریسک R)';
  if (unit === '' && /معاملات/.test(n)) return 'تعداد ' + name;
  if (unit === '') return name + ' (نسبت)';
  return name;
}

const MONTHS = /^(فروردین|اردیبهشت|خرداد|تیر|مرداد|شهریور|مهر|آبان|آذر|دی|بهمن|اسفند|ژانویه|فوریه|مارس|آوریل|اپریل|می|مه|مئی|ژوئن|جون|جولای|ژوئیه|اوت|آگوست|سپتامبر|اکتبر|نوامبر|دسامبر)(?=$|[\s\u0654*])|^20\d\d-\d\d/;

const regionKey = (s: string) => strip(s).replace(/^بازده(ی)?\s*/, '');

export function buildModel(headers: string[], rawRows: string[][], title: string, note = ''): TableModel {
  const rows = rawRows.map((r) => headers.map((_, i) => parseCell(r[i] ?? '')));
  const empty = (c: Cell) => /^(—|-|–|n\/a|)$/i.test(c.raw);
  const isNumCol = headers.map((_, i) => {
    const filled = rows.map((r) => r[i]).filter((c) => !empty(c));
    return filled.length > 0 && filled.filter((c) => c.value !== null).length / filled.length >= 0.8;
  });
  // The first column names the rows, unless the table is a bare row of values.
  const hasCat = !isNumCol[0] || (rows.length > 1 && /سال|year/i.test(headers[0] ?? ''));
  if (hasCat) isNumCol[0] = false;

  const metrics: Metric[] = [];
  headers.forEach((h, i) => {
    if (!isNumCol[i]) return;
    const unit = rows.map((r) => r[i]).find((c) => c.value !== null)?.unit ?? '';
    const name = metricName(h);
    metrics.push({ col: i, name, axis: axisName(name, unit), unit });
  });

  const textCols = headers.map((_, i) => i).filter((i) => !isNumCol[i]);
  const distinct = (i: number) => new Set(rows.map((r) => r[i].raw)).size;
  let catCol = hasCat ? 0 : -1;
  let groupCol = -1;
  if (hasCat && rows.length > 1 && distinct(0) < rows.length) {
    const uniq = textCols.find((i) => i !== 0 && distinct(i) === rows.length);
    if (uniq !== undefined) { groupCol = 0; catCol = uniq; }
  }
  const subCols = textCols.filter((i) => i !== catCol && i !== groupCol);

  const valueCells = rows.reduce((n, r) => n + metrics.filter((m) => r[m.col].value !== null).length, 0);
  const candidates = Math.max(1, headers.length - (hasCat ? 1 : 0));
  let kind: ChartKind = 'bars';
  let primary = Math.max(0, metrics.findIndex((m) => /بازده/.test(strip(m.name))));
  let groupMetrics: number[] = [];

  const longText = textCols.some((i) => i !== catCol && rows.some((r) => r[i].raw.length > 70));
  const isTime = catCol >= 0 && rows.length >= 4 && rows.filter((r) => MONTHS.test(normalizeDigits(r[catCol].raw))).length >= rows.length * 0.8;

  if (metrics.length === 0 || longText || (metrics.length / candidates < 0.5)) {
    kind = 'cards';
  } else if (valueCells <= 3 || rows.length === 1 || catCol < 0) {
    kind = 'kpi';
  } else if (isTime) {
    const cum = metrics.findIndex((m) => /تجمعی|سرمایه|cumulative|equity/i.test(strip(m.name)));
    const pct = metrics.map((m, i) => (m.unit === '%' ? i : -1)).filter((i) => i >= 0);
    if (cum >= 0) {
      kind = 'area';
      primary = cum;
    } else if (pct.length >= 2) {
      kind = 'heatmap';
      groupMetrics = pct;
    } else {
      kind = 'area';
    }
  } else {
    const rets = metrics.map((m, i) => (m.unit === '%' && /^بازده/.test(strip(m.name)) && regionKey(m.name) ? i : -1)).filter((i) => i >= 0);
    if (rets.length >= 3) {
      kind = 'grouped';
      groupMetrics = rets;
    }
  }
  return { kind, title, note, headers, rows, metrics, catCol, groupCol, subCols, primary, groupMetrics };
}

export function returnPeriod(name: string) {
  return name.trim().replace(/^بازده(ی|ِٔ|ٔ|ِ)?\s*/, '') || name;
}

export function niceTicks(min: number, max: number, count = 4): number[] {
  if (max - min < 1e-12) { max = min + 1; }
  const rough = (max - min) / count;
  const mag = Math.pow(10, Math.floor(Math.log10(rough)));
  const f = rough / mag;
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag;
  const lo = Math.floor(min / step + 1e-9) * step;
  const hi = Math.ceil(max / step - 1e-9) * step;
  const out: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) out.push(Number(v.toPrecision(10)));
  return out;
}

export function tickLabel(v: number, unit: Unit): string {
  const n = Math.abs(v) >= 1000 ? v.toLocaleString('en-US') : String(v);
  if (unit === '$') return (v < 0 ? '-$' : '$') + n.replace('-', '');
  if (unit === '%') return n + '%';
  if (unit === 'R') return n + 'R';
  return n;
}

export function engineIndex(label: string): number {
  const s = normalizeDigits(label);
  const m = /(?:موتور|E)\s*([1-4])(?!\d)/.exec(s);
  if (m) return Number(m[1]) - 1;
  const words = ['اول', 'دوم', 'سوم', 'چهارم'];
  return words.findIndex((w) => s.includes('موتور ' + w));
}
