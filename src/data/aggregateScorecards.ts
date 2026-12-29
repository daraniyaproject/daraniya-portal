// Engine-level and portfolio aggregates on the FULL-HISTORY basis, the same basis as the
// per-chart scorecards («کارنامهٔ تک‌تک چارت‌ها در تمام تاریخچه»).
// Source: vol3_charts_data.json → full_history (official audited data), which matches the
// Volume 3 report table «عملکردِ ۲۰۲۶ در برابرِ تمامِ تاریخچه» for the four engines.
// These are reported aggregates; nothing here is averaged from per-chart values.

export interface AggregateScorecard {
  id: string;
  /** 'engine1'..'engine4' or 'portfolio'. */
  engine: string;
  dataKey: string;
  labelFa: string;
  basisFa: string;
  trades: number;
  winRatePct: number;
  netReturnPct: number;
  profitFactor: number;
  maxDdPct: number;
}

export const AGGREGATE_SOURCE = 'منبع: کارنامهٔ رسمی تمام تاریخچه · جلد ۳ ᗪᗩᖇᗩᑎᎥƳᗩ';

export const ENGINE_AGGREGATES: AggregateScorecard[] = [
  { id: 'agg|engine1', engine: 'engine1', dataKey: 'E1_stage40_2_10ch', labelFa: 'کل موتور ۱', basisFa: 'تمام تاریخچهٔ موتور ۱ (اوت ۲۰۲۲ تا دسامبر ۲۰۲۶)', trades: 1484, winRatePct: 42.72, netReturnPct: 399.15, profitFactor: 1.64, maxDdPct: 18.0 },
  { id: 'agg|engine2', engine: 'engine2', dataKey: 'E2_v1_2_4ch_DXYgated', labelFa: 'کل موتور ۲', basisFa: 'تمام تاریخچهٔ موتور ۲ (جولای ۲۰۲۲ تا دسامبر ۲۰۲۶)', trades: 313, winRatePct: 61.98, netReturnPct: 41.73, profitFactor: 1.76, maxDdPct: 3.13 },
  { id: 'agg|engine3', engine: 'engine3', dataKey: 'E3_v1_2_4ch', labelFa: 'کل موتور ۳', basisFa: 'تمام تاریخچهٔ موتور ۳ (ژانویهٔ ۲۰۱۱ تا دسامبر ۲۰۲۶)', trades: 446, winRatePct: 58.52, netReturnPct: 45.3, profitFactor: 1.68, maxDdPct: 3.09 },
  { id: 'agg|engine4', engine: 'engine4', dataKey: 'E4_v1_1_5ch_swapfree', labelFa: 'کل موتور ۴', basisFa: 'تمام تاریخچهٔ موتور ۴ (جولای ۲۰۲۰ تا دسامبر ۲۰۲۶)', trades: 237, winRatePct: 40.08, netReturnPct: 39.2, profitFactor: 1.84, maxDdPct: 8.45 },
];

export const PORTFOLIO_AGGREGATE: AggregateScorecard = {
  id: 'agg|portfolio',
  engine: 'portfolio',
  dataKey: 'PORTFOLIO_4E_23ch',
  labelFa: 'کل سبد',
  basisFa: 'تمام تاریخچهٔ سبد (ژانویهٔ ۲۰۱۱ تا دسامبر ۲۰۲۶)',
  trades: 2480,
  winRatePct: 47.74,
  netReturnPct: 525.38,
  profitFactor: 1.66,
  maxDdPct: 20.42,
};

/** Prefer the live dataset when it is loaded; fall back to the transcribed official values. */
export function hydrateAggregate(
  base: AggregateScorecard,
  fullHistory: Record<string, unknown> | undefined,
): AggregateScorecard {
  const row = fullHistory?.[base.dataKey] as Record<string, unknown> | undefined;
  if (!row) return base;
  const num = (k: string, fallback: number) => (typeof row[k] === 'number' ? (row[k] as number) : fallback);
  return {
    ...base,
    trades: num('trades', base.trades),
    winRatePct: num('win_rate_pct', base.winRatePct),
    netReturnPct: num('net_return_pct', base.netReturnPct),
    profitFactor: num('profit_factor', base.profitFactor),
    maxDdPct: num('max_dd_pct', base.maxDdPct),
  };
}
