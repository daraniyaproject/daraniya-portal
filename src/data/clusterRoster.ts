import type { ClusterSplitStats, ResultsData } from './types';
import { CLUSTER_COLORS_HEX } from '../three/charts/chartUtils';
import { CLUSTER_NAMES } from '../components/vol4/ClusterInsights';

export type Period = 'train' | 'oos';
export type ClusterModelKey = 'kmeans_k4' | 'kmeans_optimal' | 'gmm_optimal';

export interface PeriodStats {
  N: number;
  PF: number;
  WR: number;
  NetPct: number;
  AvgR: number;
  MaxDDPct: number;
}

export interface ClusterSeries {
  id: string;
  code: string;
  nameFa: string;
  color: number;
  css: string;
  reference: boolean;
  train: PeriodStats;
  oos: PeriodStats;
}

export interface ClusterView {
  key: ClusterModelKey;
  label: string;
  series: ClusterSeries[];
  reference: ClusterSeries;
}

const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');

function pick(s: ClusterSplitStats, k: 'WR' | 'PF' | 'AvgR' | 'NetPct' | 'MaxDDPct'): number | null {
  const v = s.exact?.[k] ?? (s as unknown as Record<string, unknown>)[k];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

/** Null when the period has no trades or any plotted metric is missing. */
function stats(s: ClusterSplitStats | undefined): PeriodStats | null {
  if (!s || !(s.N > 0)) return null;
  const PF = pick(s, 'PF');
  const WR = pick(s, 'WR');
  const NetPct = pick(s, 'NetPct');
  const AvgR = pick(s, 'AvgR');
  const MaxDDPct = pick(s, 'MaxDDPct');
  if (PF === null || WR === null || NetPct === null || AvgR === null || MaxDDPct === null) return null;
  // A negative return cannot sit on the upward log axis; treat it as missing.
  if (NetPct < 0) return null;
  return { N: s.N, PF, WR, NetPct, AvgR, MaxDDPct };
}

const FA_NUM = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹', '۱۰'];
const faNum = (n: number) => FA_NUM[n] ?? String(n);
const EXTRA_COLORS = [0xf472b6, 0xfb923c, 0x2dd4bf];
export const REFERENCE_HEX = 0x64748b;

export function buildClusterViews(results: ResultsData): {
  views: ClusterView[];
  omitted: { key: string; reason: string }[];
} {
  const a = results.analysis1_unsupervised;
  const refTrain = stats(results.meta.train);
  const refOos = stats(results.meta.oos);
  const views: ClusterView[] = [];
  const omitted: { key: string; reason: string }[] = [];
  if (!refTrain || !refOos) return { views, omitted: [{ key: 'all', reason: 'engine totals incomplete' }] };
  const reference: ClusterSeries = {
    id: 'engine1',
    code: 'E1',
    nameFa: 'کل موتور ۱',
    color: REFERENCE_HEX,
    css: hex(REFERENCE_HEX),
    reference: true,
    train: refTrain,
    oos: refOos,
  };

  const defs: { key: ClusterModelKey; label: string }[] = [
    { key: 'kmeans_k4', label: 'چهار خوشه' },
    { key: 'kmeans_optimal', label: faNum(a.best_km_K ?? 0) + ' خوشه' },
    { key: 'gmm_optimal', label: faNum(a.best_gmm_K ?? 0) + ' ابر احتمالی' },
  ];
  for (const d of defs) {
    if (d.key === 'kmeans_optimal' && a.best_km_K === 4) continue;
    const clusters = (a[d.key] as { clusters?: { cluster: number; train: ClusterSplitStats; oos: ClusterSplitStats }[] } | undefined)
      ?.clusters;
    if (!clusters || clusters.length === 0) {
      omitted.push({ key: d.key, reason: 'no clusters' });
      continue;
    }
    const series: ClusterSeries[] = [];
    let bad = '';
    clusters.forEach((c, i) => {
      const tr = stats(c.train);
      const oo = stats(c.oos);
      if (!tr || !oo) bad = 'C' + c.cluster + ' incomplete (train N=' + c.train?.N + ', oos N=' + c.oos?.N + ')';
      const isK4 = d.key === 'kmeans_k4';
      const palette = [...CLUSTER_COLORS_HEX, ...EXTRA_COLORS];
      const color = isK4 ? (CLUSTER_COLORS_HEX[c.cluster] ?? palette[i % palette.length]) : palette[i % palette.length];
      series.push({
        id: d.key + '-c' + c.cluster,
        code: 'C' + c.cluster,
        nameFa: isK4 ? (CLUSTER_NAMES[c.cluster] ?? '') : '',
        color,
        css: hex(color),
        reference: false,
        train: tr ?? { N: 0, PF: 0, WR: 0, NetPct: 0, AvgR: 0, MaxDDPct: 0 },
        oos: oo ?? { N: 0, PF: 0, WR: 0, NetPct: 0, AvgR: 0, MaxDDPct: 0 },
      });
    });
    if (bad) {
      omitted.push({ key: d.key, reason: bad });
      continue;
    }
    views.push({ key: d.key, label: d.label, series, reference });
  }
  return { views, omitted };
}
