'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const { toCents, toAmount } = require('./money');

/**
 * Expense storage.
 *
 * The full list lives in memory and is mirrored to a JSON file after every
 * mutation, so reads are cheap and the data survives a restart without needing
 * a database. Construct with `filePath: null` for a purely in-memory store —
 * that is what the tests use.
 *
 * Records are held as `{ id, title, amountCents, category, date }`; `amountCents`
 * is converted back to a decimal `amount` on the way out (see toJSON).
 */
class ExpenseStore {
  constructor(filePath) {
    this.filePath = filePath ?? null;
    this.expenses = this.#load();
  }

  #load() {
    if (!this.filePath || !fs.existsSync(this.filePath)) return [];
    const raw = fs.readFileSync(this.filePath, 'utf8').trim();
    if (raw === '') return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new Error(`Expense file ${this.filePath} is corrupt: expected a JSON array`);
    }
    return parsed.map((record) => ({
      id: record.id,
      title: record.title,
      amountCents: toCents(record.amount),
      category: record.category,
      date: record.date,
    }));
  }

  /**
   * Write to a temp file and rename over the target. rename is atomic on POSIX,
   * so a crash mid-write leaves the previous file intact instead of truncating it.
   */
  #persist() {
    if (!this.filePath) return;

    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmpPath = `${this.filePath}.${process.pid}.tmp`;
    try {
      fs.writeFileSync(tmpPath, JSON.stringify(this.expenses.map(toJSON), null, 2), 'utf8');
      fs.renameSync(tmpPath, this.filePath);
    } catch (error) {
      fs.rmSync(tmpPath, { force: true });
      throw error;
    }
  }

  /** @returns {object} the created expense, in API shape */
  add({ title, amount, category, date }) {
    const record = {
      id: crypto.randomUUID(),
      title,
      amountCents: toCents(amount),
      category,
      date,
    };
    this.expenses.push(record);
    this.#persist();
    return toJSON(record);
  }

  /**
   * All expenses, newest first, optionally narrowed to one category.
   * Category matching is case-insensitive so "Food" and "food" are the same bucket.
   */
  list({ category } = {}) {
    // Newest first; sort is stable, so same-day expenses come back most-recently-added first.
    return this.records({ category })
      .slice()
      .reverse()
      .sort((a, b) => b.date.localeCompare(a.date))
      .map(toJSON);
  }

  /** @returns {object|null} */
  findById(id) {
    const record = this.expenses.find((expense) => expense.id === id);
    return record ? toJSON(record) : null;
  }

  /** @returns {boolean} whether anything was deleted */
  delete(id) {
    const index = this.expenses.findIndex((expense) => expense.id === id);
    if (index === -1) return false;
    this.expenses.splice(index, 1);
    this.#persist();
    return true;
  }

  /** Internal records, for the aggregation helpers (cents preserved). */
  records({ category } = {}) {
    let records = this.expenses;
    if (category !== undefined) {
      const wanted = category.trim().toLowerCase();
      records = records.filter((record) => record.category.toLowerCase() === wanted);
    }
    return records;
  }
}

function toJSON(record) {
  return {
    id: record.id,
    title: record.title,
    amount: toAmount(record.amountCents),
    category: record.category,
    date: record.date,
  };
}

module.exports = { ExpenseStore };
