import { toPersianDigits } from '@sayeh/shared';
import { GlassCard } from './UiPrimitives';

export interface ChartDatum {
  label: string;
  value: number;
}

/**
 * Reusable zero-dependency SVG glass bar chart for User (7-day) & Admin (30-day) analytics.
 */
export function SparkBarChart(props: { title: string; data: ChartDatum[]; unit?: string }) {
  const maxVal = Math.max(1, ...props.data.map((d) => d.value));
  const total = props.data.reduce((sum, d) => sum + d.value, 0);

  return (
    <GlassCard className="stack">
      <div className="row-between">
        <strong style={{ fontSize: 13 }}>{props.title}</strong>
        <span className="text-accent" style={{ fontSize: 12, fontWeight: 700 }}>
          مجموع: {toPersianDigits(total)} {props.unit ?? ''}
        </span>
      </div>
      <div className="spark-chart" role="img" aria-label={props.title}>
        {props.data.map((item, idx) => {
          const pct = Math.max(8, Math.round((item.value / maxVal) * 100));
          return (
            <div
              key={`${item.label}-${String(idx)}`}
              className="spark-chart__col"
              title={`${item.label}: ${String(item.value)}`}
            >
              <div
                className={`spark-chart__bar ${item.value > 0 ? 'spark-chart__bar--active' : ''}`}
                style={{ height: `${String(pct)}%` }}
              />
            </div>
          );
        })}
      </div>
    </GlassCard>
  );
}
