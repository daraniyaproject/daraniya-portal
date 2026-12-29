export type ThemeMode = 'dark' | 'light';

export interface LiveChartEntry {
  engine: string;
  version: string;
  chart: string;
  risk_pct?: number;
  trades?: number;
  series?: string;
  series_trades?: number;
}

export interface ManifestDatasetInfo {
  file: string;
  url: string;
  description: string;
  record_counts: Record<string, number>;
}

export interface ManifestData {
  brand: string;
  author: string;
  updated_at: string;
  portfolio_version: {
    engine1: string;
    engine2: string;
    engine3: string;
    engine4: string;
    live_charts: number;
    base_capital_usd: number;
  };
  base_url: string;
  datasets: ManifestDatasetInfo[];
  live_charts_23: LiveChartEntry[];
}

export interface EngineWindowStats {
  trades: number;
  wins: number;
  losses: number;
  win_rate_pct: number;
  net_return_pct: number;
  net_usd_on_2000: number;
  net_chart_r: number;
  net_port_r: number;
  profit_factor: number;
  expectancy_chart_r: number;
  expectancy_pct: number;
  avg_win_chart_r: number;
  avg_loss_chart_r: number;
  payoff_ratio: number;
  max_dd_pct: number;
  max_dd_usd_on_2000: number;
  max_dd_chart_r: number;
  max_dd_port_r: number;
  first_exit_date?: string;
  last_exit_date?: string;
}

export interface PerformanceWindow {
  label: string;
  engines: Record<string, EngineWindowStats>;
  portfolio?: EngineWindowStats;
}

export interface MonthlyMonthStats {
  return_pct: number;
  usd_on_2000: number;
  trades: number;
}

export interface MonthlySeriesData {
  total_months: number;
  positive_months: number;
  negative_months: number;
  flat_zero_trade_months: number;
  has_negative_month: boolean;
  negative_month_list: { month: string; return_pct: number }[];
  best_month: { month: string; return_pct: number };
  worst_month: { month: string; return_pct: number };
  months: Record<string, MonthlyMonthStats>;
}

export interface Vol3ChartsData {
  base_capital_usd: number;
  coverage: Record<
    string,
    {
      total_trades: number;
      first_entry: string;
      last_exit: string;
      charts: Record<
        string,
        {
          trades: number;
          first_entry: string;
          last_exit: string;
          risk_pct: number;
        }
      >;
    }
  >;
  windows: Record<string, PerformanceWindow>;
  monthly_2025_2026: Record<string, MonthlySeriesData>;
  full_history?: Record<string, unknown>;
}

export interface ClusterSplitStats {
  N: number;
  WR: number;
  PF: number;
  AvgR: number;
  NetR: number;
  NetPct: number;
  FullSLPct: number;
  Charts: number;
  Wins?: number;
  Losses?: number;
  MaxDDR?: number;
  MaxDDPct?: number;
  exact?: Partial<Record<'WR' | 'PF' | 'AvgR' | 'NetR' | 'NetPct' | 'MaxDDR' | 'MaxDDPct', number>>;
  start?: string;
  end?: string;
}

export interface KMeansClusterSummary {
  cluster: number;
  profile: string[];
  train: ClusterSplitStats;
  oos: ClusterSplitStats;
  all?: ClusterSplitStats;
  feature_z?: number[];
  feature_z_oos?: number[];
  feature_mean?: number[];
  feature_mean_oos?: number[];
}

export interface ResultsData {
  meta: {
    total_trades: number;
    cutoff_utc: string;
    train: ClusterSplitStats;
    oos: ClusterSplitStats;
    all?: ClusterSplitStats;
    engine_version?: string;
    cluster_features: string[];
    per_chart_split: Record<
      string,
      {
        N_total: number;
        N_train: number;
        N_oos: number;
        start: string;
        end: string;
      }
    >;
  };
  analysis1_unsupervised: {
    best_km_K?: number;
    best_gmm_K?: number;
    kmeans_k4?: {
      clusters: KMeansClusterSummary[];
      feature_train_mean?: number[];
    };
    separate_winners_vs_losers?: {
      winners?: { N_train: number };
      losers?: { N_train: number };
      centroid_max_cosine_sim?: number[];
      cosine_similarity?: number;
      max_cosine_similarity?: number;
      centroid_cosine?: number;
      [key: string]: unknown;
    };
    [key: string]: unknown;
  };
  analysis2_decision_trees?: Record<string, unknown>;
  analysis3_univariate?: Record<string, unknown>;
}

export type TradeTuple = [
  pc1: number,
  pc2: number,
  cluster: number,
  isWin: number,
  isOos: number,
  netR: number,
  chartIdx: number,
];

export interface WebData {
  evr: [number, number];
  km4_centroids: [number, number][];
  win_centroids: [number, number][];
  loss_centroids: [number, number][];
  charts: string[];
  trades: TradeTuple[];
}

export interface DaraniyaDatasets {
  manifest: ManifestData;
  vol3: Vol3ChartsData;
  results: ResultsData;
  webData: WebData;
  loadedAt: string;
}

export type VolumeId = 'vol1' | 'vol2' | 'vol3' | 'vol4';

export interface VolumeMetricHighlight {
  label: string;
  value: string;
  sublabel: string;
}

export interface VolumeMetadata {
  id: VolumeId;
  numberFa: string;
  dateLabel: string;
  title: string;
  subtitle: string;
  description: string;
  sceneCaption: string;
  sculptureLegend: {
    code: string;
    label: string;
    detail: string;
    accentHex: string;
  }[];
  highlights: VolumeMetricHighlight[];
}
