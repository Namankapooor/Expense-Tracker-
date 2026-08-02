'use strict';

const fs = require('node:fs');
const path = require('node:path');

const { buildApp, addExpense, request } = require('./helpers');
const { todayIso } = require('../src/validation');

let app;

beforeEach(() => {
  ({ app } = buildApp());
});

describe('POST /expenses', () => {
  it('creates an expense and returns it with a generated id', async () => {
    const response = await request(app)
      .post('/expenses')
      .send({ title: 'Coffee', amount: 4.5, category: 'Food', date: '2026-08-01' });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: expect.any(String),
      title: 'Coffee',
      amount: 4.5,
      category: 'Food',
      date: '2026-08-01',
    });
  });

  it('gives every expense a distinct id', async () => {
    const payload = { title: 'Coffee', amount: 4.5, category: 'Food' };
    const first = await addExpense(app, payload);
    const second = await addExpense(app, payload);

    expect(first.id).not.toBe(second.id);
  });

  it('defaults the date to today when it is omitted', async () => {
    const created = await addExpense(app, { title: 'Bus', amount: 2, category: 'Travel' });

    expect(created.date).toBe(todayIso());
  });

  it('trims whitespace from title and category', async () => {
    const created = await addExpense(app, {
      title: '  Lunch  ',
      amount: 9.99,
      category: '  food  ',
    });

    expect(created).toMatchObject({ title: 'Lunch', category: 'food' });
  });

  describe('rejects invalid payloads with 400', () => {
    const cases = {
      'missing title': { amount: 5, category: 'Food' },
      'missing amount': { title: 'x', category: 'Food' },
      'missing category': { title: 'x', amount: 5 },
      'empty title': { title: '', amount: 5, category: 'Food' },
      'whitespace-only title': { title: '   ', amount: 5, category: 'Food' },
      'whitespace-only category': { title: 'x', amount: 5, category: '   ' },
      'zero amount': { title: 'x', amount: 0, category: 'Food' },
      'negative amount': { title: 'x', amount: -5, category: 'Food' },
      'amount below one cent': { title: 'x', amount: 1.005, category: 'Food' },
      'amount as a string': { title: 'x', amount: '5', category: 'Food' },
      'non-ISO date': { title: 'x', amount: 5, category: 'Food', date: '01-08-2026' },
      'impossible date': { title: 'x', amount: 5, category: 'Food', date: '2026-02-31' },
      'client-supplied id': { title: 'x', amount: 5, category: 'Food', id: 'hand-picked' },
      'unknown field': { title: 'x', amount: 5, category: 'Food', currency: 'USD' },
    };

    it.each(Object.entries(cases))('%s', async (_name, payload) => {
      const response = await request(app).post('/expenses').send(payload);

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Validation failed');
      expect(response.body.details.length).toBeGreaterThan(0);
    });
  });

  it('reports every problem at once rather than one at a time', async () => {
    const response = await request(app).post('/expenses').send({ amount: -1 });

    const fields = response.body.details.map((detail) => detail.field);
    expect(fields).toEqual(expect.arrayContaining(['title', 'amount', 'category']));
  });

  it('returns a JSON error for a malformed body', async () => {
    const response = await request(app)
      .post('/expenses')
      .set('Content-Type', 'application/json')
      .send('{"title": broken}');

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/not valid JSON/i);
  });
});

describe('GET /expenses', () => {
  it('starts empty', async () => {
    const response = await request(app).get('/expenses');

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it('returns every expense, newest first', async () => {
    await addExpense(app, { title: 'Coffee', amount: 4.5, category: 'Food', date: '2026-07-01' });
    await addExpense(app, { title: 'Rent', amount: 1200, category: 'Housing', date: '2026-08-01' });

    const response = await request(app).get('/expenses');

    expect(response.body.map((expense) => expense.title)).toEqual(['Rent', 'Coffee']);
  });

  it('filters by category', async () => {
    await addExpense(app, { title: 'Coffee', amount: 4.5, category: 'Food', date: '2026-08-01' });
    await addExpense(app, { title: 'Lunch', amount: 12, category: 'Food', date: '2026-08-02' });
    await addExpense(app, { title: 'Rent', amount: 1200, category: 'Housing', date: '2026-08-01' });

    const response = await request(app).get('/expenses').query({ category: 'Food' });

    expect(response.body.map((expense) => expense.title).sort()).toEqual(['Coffee', 'Lunch']);
  });

  it('matches categories case-insensitively', async () => {
    await addExpense(app, { title: 'Coffee', amount: 4.5, category: 'Food' });

    const response = await request(app).get('/expenses').query({ category: 'fOOd' });

    expect(response.body).toHaveLength(1);
  });

  it('returns an empty list for a category with no expenses', async () => {
    await addExpense(app, { title: 'Coffee', amount: 4.5, category: 'Food' });

    const response = await request(app).get('/expenses').query({ category: 'Yachts' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });
});

describe('GET /expenses/:id', () => {
  it('returns the matching expense', async () => {
    const created = await addExpense(app, { title: 'Coffee', amount: 4.5, category: 'Food' });

    const response = await request(app).get(`/expenses/${created.id}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual(created);
  });

  it('404s for an unknown id', async () => {
    const response = await request(app).get('/expenses/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body.error).toContain('does-not-exist');
  });
});

describe('DELETE /expenses/:id', () => {
  it('deletes the expense and returns 204', async () => {
    const created = await addExpense(app, { title: 'Coffee', amount: 4.5, category: 'Food' });

    const response = await request(app).delete(`/expenses/${created.id}`);

    expect(response.status).toBe(204);
    expect(response.body).toEqual({});
    await expect(request(app).get('/expenses').then((r) => r.body)).resolves.toEqual([]);
  });

  it('leaves the other expenses alone', async () => {
    const keep = await addExpense(app, { title: 'Rent', amount: 1200, category: 'Housing' });
    const drop = await addExpense(app, { title: 'Coffee', amount: 4.5, category: 'Food' });

    await request(app).delete(`/expenses/${drop.id}`);

    const remaining = await request(app).get('/expenses');
    expect(remaining.body.map((expense) => expense.id)).toEqual([keep.id]);
  });

  it('404s for an unknown id', async () => {
    const response = await request(app).delete('/expenses/does-not-exist');

    expect(response.status).toBe(404);
  });

  it('404s when the same expense is deleted twice', async () => {
    const created = await addExpense(app, { title: 'Coffee', amount: 4.5, category: 'Food' });

    expect((await request(app).delete(`/expenses/${created.id}`)).status).toBe(204);
    expect((await request(app).delete(`/expenses/${created.id}`)).status).toBe(404);
  });
});

describe('misc', () => {
  it('answers the health check', async () => {
    const response = await request(app).get('/health');

    expect(response.body).toEqual({ status: 'ok' });
  });

  it('404s unknown routes as JSON', async () => {
    const response = await request(app).get('/nope');

    expect(response.status).toBe(404);
    expect(response.body.error).toContain('/nope');
  });

  it('lists the endpoints at /api', async () => {
    const response = await request(app).get('/api');

    expect(response.status).toBe(200);
    expect(response.body.endpoints).toHaveProperty('POST /expenses');
  });
});

/**
 * The UI is a separate Vite project (../frontend) and its build output is not
 * checked in, so these only run once `npm run build` has produced it. Skipping
 * rather than failing keeps `npm test` meaningful in a fresh clone; the suite
 * reports the skip so a missing build is visible rather than silently green.
 */
const CLIENT_INDEX = path.join(__dirname, '..', '..', 'frontend', 'dist', 'index.html');
const describeIfBuilt = fs.existsSync(CLIENT_INDEX) ? describe : describe.skip;

describeIfBuilt('built UI', () => {
  it('serves the page at /', async () => {
    const response = await request(app).get('/');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/text\/html/);
    expect(response.text).toContain('<div id="root">');
  });

  it('serves every asset the page references', async () => {
    const page = await request(app).get('/');
    const assets = [...page.text.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);

    // A build that referenced nothing would make the assertions below vacuous.
    expect(assets.length).toBeGreaterThan(0);

    for (const asset of assets) {
      const response = await request(app).get(asset);
      expect(response.status).toBe(200);
    }
  });

  it('does not let a static file shadow the API', async () => {
    const response = await request(app).get('/expenses');

    expect(response.headers['content-type']).toMatch(/application\/json/);
  });
});
