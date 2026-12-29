// Per-chart scorecard, transcribed verbatim from the audited Volume 3 report
// "DARANIYA_4Engines_Performance_Report.md", section «کارنامهٔ تک‌تک چارت‌ها در تمام تاریخچه»
// (https://raw.githubusercontent.com/daraniyaproject/daraniya-docs/main/src/data/DARANIYA_4Engines_Performance_Report.md).
// Values are full-history, at each chart's live risk. Nothing here is estimated.
// The Engine 3 daily trio is reported only as one combined series ("DXY-1D 3-Pair Core").

export interface ChartScorecard {
  /** Row key as printed in the report table. */
  reportKey: string;
  trades: number;
  winRatePct: number;
  netReturnPct: number;
  profitFactor: number;
  maxDdPct: number;
  /** True when the row is a combined series shared by several live charts. */
  sharedSeries?: boolean;
}

export const CHART_SCORECARD_SOURCE =
  'DARANIYA_4Engines_Performance_Report.md · کارنامهٔ تک‌تک چارت‌ها در تمام تاریخچه';

export const CHART_SCORECARDS: Record<string, ChartScorecard> = {
  'BTCUSD 2h': { reportKey: 'BTCUSD 2h', trades: 179, winRatePct: 35.75, netReturnPct: 46.22, profitFactor: 1.48, maxDdPct: 12.04 },
  'EURUSD 15m': { reportKey: 'EURUSD 15m', trades: 176, winRatePct: 46.59, netReturnPct: 62.39, profitFactor: 1.67, maxDdPct: 7.89 },
  'EURUSD 1h': { reportKey: 'EURUSD 1h', trades: 126, winRatePct: 44.44, netReturnPct: 30.34, profitFactor: 1.53, maxDdPct: 10.0 },
  'EURUSD 5m': { reportKey: 'EURUSD 5m', trades: 186, winRatePct: 40.86, netReturnPct: 23.98, profitFactor: 1.47, maxDdPct: 6.8 },
  'NDQUSD 5m': { reportKey: 'NDQUSD 5m', trades: 190, winRatePct: 35.26, netReturnPct: 16.84, profitFactor: 1.37, maxDdPct: 4.81 },
  'USDCAD 1h': { reportKey: 'USDCAD 1h', trades: 141, winRatePct: 46.1, netReturnPct: 38.75, profitFactor: 1.61, maxDdPct: 8.84 },
  'XAGUSD 1h': { reportKey: 'XAGUSD 1h', trades: 129, winRatePct: 51.16, netReturnPct: 47.07, profitFactor: 1.92, maxDdPct: 9.76 },
  'XAUUSD 15m': { reportKey: 'XAUUSD 15m', trades: 190, winRatePct: 41.58, netReturnPct: 60.89, profitFactor: 1.69, maxDdPct: 18.33 },
  'XAUUSD 2h': { reportKey: 'XAUUSD 2h', trades: 112, winRatePct: 46.43, netReturnPct: 40.46, profitFactor: 1.76, maxDdPct: 13.16 },
  'XAUUSD 4h': { reportKey: 'XAUUSD 4h', trades: 55, winRatePct: 49.09, netReturnPct: 32.21, profitFactor: 2.12, maxDdPct: 5.3 },
  'DJIUSD 4h': { reportKey: 'DJIUSD 4h', trades: 93, winRatePct: 63.44, netReturnPct: 12.19, profitFactor: 1.78, maxDdPct: 1.59 },
  'EURGBP 1D': { reportKey: 'EURGBP 1D', trades: 64, winRatePct: 60.94, netReturnPct: 9.48, profitFactor: 1.68, maxDdPct: 2.21 },
  'NDQUSD 4h': { reportKey: 'NDQUSD 4h', trades: 120, winRatePct: 60.0, netReturnPct: 14.3, profitFactor: 1.7, maxDdPct: 2.66 },
  'SPXUSD 4h': { reportKey: 'SPXUSD 4h', trades: 36, winRatePct: 66.67, netReturnPct: 5.76, profitFactor: 2.11, maxDdPct: 1.4 },
  'USDCHF 4h vs EURUSD': { reportKey: 'USDCHF 4h vs EURUSD', trades: 250, winRatePct: 52.8, netReturnPct: 28.82, profitFactor: 1.6, maxDdPct: 3.09 },
  'USDCHF 1D vs DXY': { reportKey: 'DXY-1D 3-Pair Core', trades: 196, winRatePct: 65.82, netReturnPct: 16.48, profitFactor: 1.87, maxDdPct: 1.79, sharedSeries: true },
  'USDCAD 1D vs DXY': { reportKey: 'DXY-1D 3-Pair Core', trades: 196, winRatePct: 65.82, netReturnPct: 16.48, profitFactor: 1.87, maxDdPct: 1.79, sharedSeries: true },
  'USDJPY 1D vs DXY': { reportKey: 'DXY-1D 3-Pair Core', trades: 196, winRatePct: 65.82, netReturnPct: 16.48, profitFactor: 1.87, maxDdPct: 1.79, sharedSeries: true },
  'ADAUSD 1D': { reportKey: 'ADAUSD 1D', trades: 43, winRatePct: 48.84, netReturnPct: 8.89, profitFactor: 2.35, maxDdPct: 1.44 },
  'BNBUSD 1D': { reportKey: 'BNBUSD 1D', trades: 50, winRatePct: 40.0, netReturnPct: 3.36, profitFactor: 1.32, maxDdPct: 2.41 },
  'BTCUSD 1D': { reportKey: 'BTCUSD 1D', trades: 51, winRatePct: 37.25, netReturnPct: 6.35, profitFactor: 1.6, maxDdPct: 2.3 },
  'ETHUSD 1D': { reportKey: 'ETHUSD 1D', trades: 44, winRatePct: 43.18, netReturnPct: 9.44, profitFactor: 2.12, maxDdPct: 3.57 },
  'XRPUSD 1D': { reportKey: 'XRPUSD 1D', trades: 49, winRatePct: 32.65, netReturnPct: 11.16, profitFactor: 2.02, maxDdPct: 4.68 },
};
