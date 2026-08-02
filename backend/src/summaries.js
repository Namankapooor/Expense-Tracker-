'use strict';

const { toAmount } = require('./money');

/**
 * Aggregation helpers. These are pure functions over internal records
 * (`{ amountCents, category, date }`) so they can be unit-tested without HTTP
 * or storage, and so the sums stay in integer cents until the final conversion.
 */

/**
 * Total, count, and a per-category breakdown.
 *
 * Categories are grouped case-insensitively, and reported using the casing that
 * was seen first — otherwise "Food" and "food" would show up as two lines.
 */
function summarise(records) {
  const buckets = new Map();
  let totalCents = 0;

  for (const record of records) {
    totalCents += record.amountCents;
    const key = record.category.toLowerCase();
    const bucket = buckets.get(key) ?? { label: record.category, cents: 0, count: 0 };
    bucket.cents += record.amountCents;
    bucket.count += 1;
    buckets.set(key, bucket);
  }

  const byCategory = {};
  for (const { label, cents, count } of buckets.values()) {
    byCategory[label] = { total: toAmount(cents), count };
  }

  return { total: toAmount(totalCents), count: records.length, byCategory };
}

/** The same breakdown, grouped into calendar months, most recent month first. */
function summariseByMonth(records) {
  const byMonth = new Map();
  for (const record of records) {
    const month = record.date.slice(0, 7); // YYYY-MM
    if (!byMonth.has(month)) byMonth.set(month, []);
    byMonth.get(month).push(record);
  }

  const months = [...byMonth.keys()]
    .sort((a, b) => b.localeCompare(a))
    .map((month) => ({ month, ...summarise(byMonth.get(month)) }));

  return { months };
}

module.exports = { summarise, summariseByMonth };
