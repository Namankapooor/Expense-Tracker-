'use strict';

const fs = require('node:fs');
const path = require('node:path');

const express = require('express');

const { ExpenseStore } = require('./store');
const { createExpensesRouter } = require('./routes/expenses');

/**
 * The React app's build output. `npm run build` in frontend/ produces it; if it
 * has not been built yet the API still works and only the UI is missing, which
 * is why the static middleware below is conditional.
 */
const CLIENT_DIR = path.join(__dirname, '..', '..', 'frontend', 'dist');
const hasClientBuild = () => fs.existsSync(path.join(CLIENT_DIR, 'index.html'));

/**
 * Build the Express app.
 *
 * The store is injected so tests can supply an in-memory one and never touch
 * the real data file.
 *
 * @param {{ store?: ExpenseStore }} [options]
 */
function createApp({ store = new ExpenseStore(null) } = {}) {
  const app = express();

  app.use(express.json({ limit: '100kb' }));

  app.get('/health', (req, res) => res.json({ status: 'ok' }));

  // The built React app. Vite emits hashed filenames under /assets, so these
  // paths can never collide with the API routes registered below.
  if (hasClientBuild()) {
    app.use(express.static(CLIENT_DIR));
  }

  // The endpoint index used to live at '/', which now serves the UI.
  app.get('/api', (req, res) => {
    res.json({
      name: 'Expense Tracker API',
      version: require('../package.json').version,
      endpoints: {
        'POST /expenses': 'Add an expense',
        'GET /expenses': 'List expenses (optional ?category=)',
        'GET /expenses/:id': 'Fetch one expense',
        'DELETE /expenses/:id': 'Delete an expense',
        'GET /expenses/summary': 'Total spend overall and per category (optional ?category=)',
        'GET /expenses/summary/monthly': 'Per-month breakdown (optional ?category=)',
        'GET /health': 'Liveness check',
        'GET /': 'Browser UI',
      },
    });
  });

  app.use('/expenses', createExpensesRouter(store));

  app.use((req, res) => {
    res.status(404).json({ error: `Cannot ${req.method} ${req.path}` });
  });

  // Express surfaces a malformed JSON body as a SyntaxError from the body
  // parser; without this it would come back as an HTML 400 page.
  app.use((err, req, res, next) => {
    if (err instanceof SyntaxError && 'body' in err) {
      return res.status(400).json({ error: 'Request body is not valid JSON' });
    }
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Request body is too large' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

module.exports = { createApp };
