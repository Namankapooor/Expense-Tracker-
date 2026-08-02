'use strict';

const request = require('supertest');

const { createApp } = require('../src/app');
const { ExpenseStore } = require('../src/store');

/** An app backed by a fresh in-memory store, so tests never touch real data. */
function buildApp() {
  const store = new ExpenseStore(null);
  return { app: createApp({ store }), store };
}

/** POST an expense and return the created body, failing loudly if it was rejected. */
async function addExpense(app, expense) {
  const response = await request(app).post('/expenses').send(expense);
  if (response.status !== 201) {
    throw new Error(`Expected 201, got ${response.status}: ${JSON.stringify(response.body)}`);
  }
  return response.body;
}

module.exports = { buildApp, addExpense, request };
