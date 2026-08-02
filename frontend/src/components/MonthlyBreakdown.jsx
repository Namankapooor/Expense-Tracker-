import { formatAmount, formatMonth } from '../format.js';

export default function MonthlyBreakdown({ months }) {
  if (months.length === 0) {
    return <p className="empty">No expenses to break down yet.</p>;
  }

  return (
    <div>
      {months.map((month) => (
        <Month key={month.month} month={month} />
      ))}
    </div>
  );
}

function Month({ month }) {
  // Bars are scaled against the largest category in *this* month, so a quiet
  // month is still readable rather than a row of slivers.
  const buckets = Object.entries(month.byCategory).sort((a, b) => b[1].total - a[1].total);
  const largest = buckets.length > 0 ? buckets[0][1].total : 0;

  return (
    <div className="month">
      <div className="month-header">
        <span className="month-name">
          {formatMonth(month.month)}
          <span className="month-count">
            {' '}
            {month.count} {month.count === 1 ? 'expense' : 'expenses'}
          </span>
        </span>
        <span className="month-total">{formatAmount(month.total)}</span>
      </div>

      {buckets.map(([category, bucket]) => (
        <div className="bar-row" key={category}>
          <span className="bar-label" title={category}>
            {category}
          </span>
          <div className="bar-track">
            <div
              className="bar-fill"
              style={{ width: `${largest > 0 ? (bucket.total / largest) * 100 : 0}%` }}
            />
          </div>
          <span className="bar-value">{formatAmount(bucket.total)}</span>
        </div>
      ))}
    </div>
  );
}
