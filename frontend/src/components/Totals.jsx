import { formatAmount } from '../format.js';

function Stat({ label, value }) {
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
    </div>
  );
}

export default function Totals({ summary }) {
  const buckets = Object.entries(summary.byCategory);
  const largest =
    buckets.length > 0 ? buckets.reduce((a, b) => (b[1].total > a[1].total ? b : a)) : null;

  return (
    <section className="totals" aria-label="Totals">
      <Stat label="Total spend" value={formatAmount(summary.total)} />
      <Stat label="Expenses" value={String(summary.count)} />
      <Stat
        label="Largest category"
        value={largest ? `${largest[0]} · ${formatAmount(largest[1].total)}` : '—'}
      />
    </section>
  );
}
