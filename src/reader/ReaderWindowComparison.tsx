import { useState } from 'react';
import type { Vol3ChartsData } from '../data/types';
import { SERIES_DEFS } from '../three/charts/chartUtils';
import { Chart3WindowComparison2D, type ComparisonMetricKey } from '../components/charts2d/Chart3WindowComparison2D';

const METRIC_OPTIONS: { id: ComparisonMetricKey; label: string }[] = [
  { id: 'net_return_pct', label: 'بازدهی ساده (%)' },
  { id: 'profit_factor', label: 'ضریب سود (PF)' },
  { id: 'max_dd_pct', label: 'بیشینه افت (%)' },
  { id: 'ret_dd', label: 'نسبت Ret/DD' },
];

/** Studio chart 3 (Portfolio and E1–E4 over 3M, 6M, 1Y 2026 and 2Y), moved into Volume 3 after the window cards. */
export function ReaderWindowComparison({ vol3 }: { vol3: Vol3ChartsData | null }) {
  const [metric, setMetric] = useState<ComparisonMetricKey>('net_return_pct');
  if (!vol3) return null;
  return (
    <figure className="rc rc-chart rc-wincompare" data-rc-kind="window-comparison" id="vol3-window-comparison">
      <figcaption className="rc-head">
        <span className="rc-kind">مقایسهٔ بازه‌ها و موتورها</span>
        <strong>سبد و چهار موتور در چهار پنجرهٔ زمانی</strong>
      </figcaption>
      <div className="rc-wincompare-controls">
        <div className="rc-chips" role="group" aria-label="شاخص مقایسه">
          {METRIC_OPTIONS.map((opt) => (
            <button key={opt.id} type="button" aria-pressed={metric === opt.id} onClick={() => setMetric(opt.id)}>
              {opt.label}
            </button>
          ))}
        </div>
        <div className="rc-wincompare-legend" aria-label="رنگ سری‌ها">
          {SERIES_DEFS.map((s) => (
            <span key={s.key} dir="ltr">
              <i style={{ backgroundColor: s.colorCss }} aria-hidden="true" />
              {s.shortLabel}
            </span>
          ))}
        </div>
      </div>
      <Chart3WindowComparison2D vol3={vol3} metric={metric} />
    </figure>
  );
}
