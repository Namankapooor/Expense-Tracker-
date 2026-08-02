'use strict';

const MAX_TITLE_LENGTH = 200;
const MAX_CATEGORY_LENGTH = 100;
const MAX_AMOUNT = 1_000_000_000;
const ALLOWED_FIELDS = new Set(['title', 'amount', 'category', 'date']);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Today in the server's local timezone, as YYYY-MM-DD. */
function todayIso() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * `new Date('2026-02-31')` rolls over to March rather than failing, so the
 * round-trip check below is what actually rejects impossible calendar dates.
 */
function isRealDate(value) {
  if (!ISO_DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

function validateString(value, field, maxLength, errors) {
  if (typeof value !== 'string') {
    errors.push({ field, message: `${field} is required and must be a string` });
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    errors.push({ field, message: `${field} must not be empty` });
    return undefined;
  }
  if (trimmed.length > maxLength) {
    errors.push({ field, message: `${field} must be at most ${maxLength} characters` });
    return undefined;
  }
  return trimmed;
}

function validateAmount(value, errors) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    errors.push({ field: 'amount', message: 'amount is required and must be a number' });
    return undefined;
  }
  if (value <= 0) {
    errors.push({ field: 'amount', message: 'amount must be greater than 0' });
    return undefined;
  }
  if (value > MAX_AMOUNT) {
    errors.push({ field: 'amount', message: `amount must be at most ${MAX_AMOUNT}` });
    return undefined;
  }
  if (Math.round(value * 100) !== Number((value * 100).toFixed(4))) {
    errors.push({ field: 'amount', message: 'amount must have at most 2 decimal places' });
    return undefined;
  }
  return value;
}

function validateDate(value, errors) {
  if (value === undefined) return todayIso();
  if (typeof value !== 'string' || !isRealDate(value)) {
    errors.push({ field: 'date', message: 'date must be a real calendar date in YYYY-MM-DD form' });
    return undefined;
  }
  return value;
}

/**
 * Validate a POST /expenses body.
 *
 * @returns {{ok: true, value: {title: string, amount: number, category: string, date: string}}
 *          | {ok: false, errors: Array<{field: string, message: string}>}}
 */
function validateExpense(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, errors: [{ field: 'body', message: 'request body must be a JSON object' }] };
  }

  const errors = [];
  // Unknown fields are rejected rather than ignored: a client sending its own
  // "id" or a typo'd "amout" should hear about it, not silently lose the value.
  for (const key of Object.keys(body)) {
    if (!ALLOWED_FIELDS.has(key)) {
      errors.push({ field: key, message: `unknown field '${key}'` });
    }
  }

  const title = validateString(body.title, 'title', MAX_TITLE_LENGTH, errors);
  const amount = validateAmount(body.amount, errors);
  const category = validateString(body.category, 'category', MAX_CATEGORY_LENGTH, errors);
  const date = validateDate(body.date, errors);

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { title, amount, category, date } };
}

module.exports = { validateExpense, todayIso, isRealDate };
