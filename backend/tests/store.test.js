'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { ExpenseStore } = require('../src/store');

let dir;
let file;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'expense-store-'));
  file = path.join(dir, 'expenses.json');
});

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

const coffee = { title: 'Coffee', amount: 4.5, category: 'Food', date: '2026-08-01' };

describe('file persistence', () => {
  it('starts empty when the file does not exist yet', () => {
    expect(new ExpenseStore(file).list()).toEqual([]);
  });

  it('survives a restart', () => {
    const created = new ExpenseStore(file).add(coffee);

    const reopened = new ExpenseStore(file);

    expect(reopened.list()).toEqual([created]);
  });

  it('persists deletions', () => {
    const store = new ExpenseStore(file);
    const created = store.add(coffee);
    store.add({ title: 'Rent', amount: 1200, category: 'Housing', date: '2026-08-01' });

    store.delete(created.id);

    expect(new ExpenseStore(file).list().map((e) => e.title)).toEqual(['Rent']);
  });

  it('creates the data directory if it is missing', () => {
    const nested = path.join(dir, 'deeply', 'nested', 'expenses.json');

    new ExpenseStore(nested).add(coffee);

    expect(fs.existsSync(nested)).toBe(true);
  });

  it('writes human-readable JSON with decimal amounts', () => {
    new ExpenseStore(file).add(coffee);

    const written = JSON.parse(fs.readFileSync(file, 'utf8'));

    expect(written).toEqual([{ id: expect.any(String), ...coffee }]);
  });

  it('tolerates an empty file', () => {
    fs.writeFileSync(file, '   ');

    expect(new ExpenseStore(file).list()).toEqual([]);
  });

  it('fails loudly on a corrupt file rather than silently losing data', () => {
    fs.writeFileSync(file, '{"not": "an array"}');

    expect(() => new ExpenseStore(file)).toThrow(/corrupt/);
  });

  it('leaves no temp files behind', () => {
    new ExpenseStore(file).add(coffee);

    expect(fs.readdirSync(dir)).toEqual(['expenses.json']);
  });

  it('keeps amounts exact through a save/load round-trip', () => {
    const store = new ExpenseStore(file);
    store.add({ title: 'A', amount: 0.1, category: 'Food', date: '2026-08-01' });
    store.add({ title: 'B', amount: 0.2, category: 'Food', date: '2026-08-01' });

    const reopened = new ExpenseStore(file);
    const totalCents = reopened.records().reduce((sum, r) => sum + r.amountCents, 0);

    expect(totalCents).toBe(30);
  });
});

describe('in-memory mode', () => {
  it('writes nothing to disk', () => {
    const store = new ExpenseStore(null);

    store.add(coffee);

    expect(store.list()).toHaveLength(1);
    expect(fs.readdirSync(dir)).toEqual([]);
  });
});
