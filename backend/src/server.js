'use strict';

const path = require('node:path');

const { createApp } = require('./app');
const { ExpenseStore } = require('./store');

const PORT = Number(process.env.PORT) || 3000;
const DATA_FILE =
  process.env.EXPENSES_FILE || path.join(__dirname, '..', 'data', 'expenses.json');

const store = new ExpenseStore(DATA_FILE);
const app = createApp({ store });

const server = app.listen(PORT, () => {
  console.log(`Expense Tracker API listening on http://localhost:${PORT}`);
  console.log(`Storing expenses in ${DATA_FILE}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}

module.exports = { server };
