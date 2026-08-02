'use strict';

/**
 * Money helpers.
 *
 * Amounts are held as integer cents internally. Summing floats drifts
 * (0.1 + 0.2 === 0.30000000000000004), which shows up as soon as you total a
 * list of expenses, so all arithmetic happens on integers and we only convert
 * back to a decimal number at the edge when building a JSON response.
 */

/** @param {number} amount a value already validated as having <= 2 decimals */
function toCents(amount) {
  return Math.round(amount * 100);
}

/** @param {number} cents */
function toAmount(cents) {
  return Number((cents / 100).toFixed(2));
}

module.exports = { toCents, toAmount };
