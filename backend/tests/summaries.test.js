'use strict';

const { buildApp, addExpense, request } = require('./helpers');

let app;

beforeEach(() => {
  ({ app } = buildApp());
});

async function seed() {
  await addExpense(app, { title: 'Coffee', amount: 4.5, category: 'Food', date: '2026-08-01' });
  await addExpense(app, { title: 'Lunch', amount: 12.25, category: 'Food', date: '2026-08-15' });
  await addExpense(app, { title: 'Rent', amount: 1200, category: 'Housing', date: '2026-08-01' });
  await addExpense(app, { title: 'Bus', amount: 2.4, category: 'Travel', date: '2026-07-20' });
}

describe('GET /expenses/summary', () => {
  it('is zeroed out when there are no expenses', async () => {
    const response = await request(app).get('/expenses/summary');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ total: 0, count: 0, byCategory: {} });
  });

  it('totals everything and breaks it down per category', async () => {
    await seed();

    const response = await request(app).get('/expenses/summary');

    expect(response.body).toEqual({
      total: 1219.15,
      count: 4,
      byCategory: {
        Food: { total: 16.75, count: 2 },
        Housing: { total: 1200, count: 1 },
        Travel: { total: 2.4, count: 1 },
      },
    });
  });

  it('narrows to a single category when asked', async () => {
    await seed();

    const response = await request(app).get('/expenses/summary').query({ category: 'food' });

    expect(response.body).toEqual({
      total: 16.75,
      count: 2,
      byCategory: { Food: { total: 16.75, count: 2 } },
    });
  });

  it('merges categories that differ only by casing', async () => {
    await addExpense(app, { title: 'Coffee', amount: 4.5, category: 'Food' });
    await addExpense(app, { title: 'Lunch', amount: 5.5, category: 'food' });

    const response = await request(app).get('/expenses/summary');

    // Reported under the casing seen first.
    expect(response.body.byCategory).toEqual({ Food: { total: 10, count: 2 } });
  });

  it('adds amounts exactly, without floating-point drift', async () => {
    await addExpense(app, { title: 'A', amount: 0.1, category: 'Food' });
    await addExpense(app, { title: 'B', amount: 0.2, category: 'Food' });

    const response = await request(app).get('/expenses/summary');

    // 0.1 + 0.2 === 0.30000000000000004 in plain float arithmetic.
    expect(response.body.total).toBe(0.3);
  });

  it('stays exact across many small amounts', async () => {
    for (let i = 0; i < 10; i += 1) {
      await addExpense(app, { title: `Snack ${i}`, amount: 0.07, category: 'Food' });
    }

    const response = await request(app).get('/expenses/summary');

    expect(response.body.total).toBe(0.7);
  });

  it('is not shadowed by the /expenses/:id route', async () => {
    const response = await request(app).get('/expenses/summary');

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('byCategory');
  });

  it('drops a deleted expense from the totals', async () => {
    const created = await addExpense(app, { title: 'Coffee', amount: 4.5, category: 'Food' });
    await addExpense(app, { title: 'Rent', amount: 1200, category: 'Housing' });

    await request(app).delete(`/expenses/${created.id}`);
    const response = await request(app).get('/expenses/summary');

    expect(response.body.total).toBe(1200);
    expect(response.body.byCategory).not.toHaveProperty('Food');
  });
});

describe('GET /expenses/summary/monthly', () => {
  it('returns no months when there are no expenses', async () => {
    const response = await request(app).get('/expenses/summary/monthly');

    expect(response.body).toEqual({ months: [] });
  });

  it('groups by calendar month, most recent first', async () => {
    await seed();

    const response = await request(app).get('/expenses/summary/monthly');

    expect(response.body.months.map((month) => month.month)).toEqual(['2026-08', '2026-07']);
    expect(response.body.months[0]).toEqual({
      month: '2026-08',
      total: 1216.75,
      count: 3,
      byCategory: {
        Food: { total: 16.75, count: 2 },
        Housing: { total: 1200, count: 1 },
      },
    });
  });

  it('honours the category filter', async () => {
    await seed();

    const response = await request(app)
      .get('/expenses/summary/monthly')
      .query({ category: 'Food' });

    expect(response.body.months).toEqual([
      {
        month: '2026-08',
        total: 16.75,
        count: 2,
        byCategory: { Food: { total: 16.75, count: 2 } },
      },
    ]);
  });

  it('keeps the same month in different years apart', async () => {
    await addExpense(app, { title: 'Old', amount: 10, category: 'Food', date: '2025-08-01' });
    await addExpense(app, { title: 'New', amount: 20, category: 'Food', date: '2026-08-01' });

    const response = await request(app).get('/expenses/summary/monthly');

    expect(response.body.months.map((month) => month.month)).toEqual(['2026-08', '2025-08']);
  });
});
