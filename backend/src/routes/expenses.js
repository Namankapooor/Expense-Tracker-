'use strict';

const express = require('express');

const { validateExpense } = require('../validation');
const { summarise, summariseByMonth } = require('../summaries');

/**
 * @param {import('../store').ExpenseStore} store
 */
function createExpensesRouter(store) {
  const router = express.Router();

  /** `?category=` is optional; an empty string is treated as "no filter". */
  function categoryFilter(req) {
    const { category } = req.query;
    if (typeof category !== 'string' || category.trim() === '') return {};
    return { category };
  }

  // POST /expenses - add an expense
  router.post('/', (req, res) => {
    const result = validateExpense(req.body);
    if (!result.ok) {
      return res.status(400).json({ error: 'Validation failed', details: result.errors });
    }
    return res.status(201).json(store.add(result.value));
  });

  // GET /expenses - all expenses, optionally filtered by category
  router.get('/', (req, res) => {
    res.json(store.list(categoryFilter(req)));
  });

  // GET /expenses/summary - totals overall and per category.
  // Declared before /:id so "summary" is not read as an expense id.
  router.get('/summary', (req, res) => {
    res.json(summarise(store.records(categoryFilter(req))));
  });

  // GET /expenses/summary/monthly - bonus: per-month breakdown
  router.get('/summary/monthly', (req, res) => {
    res.json(summariseByMonth(store.records(categoryFilter(req))));
  });

  // GET /expenses/:id - a single expense
  router.get('/:id', (req, res) => {
    const expense = store.findById(req.params.id);
    if (!expense) {
      return res.status(404).json({ error: `No expense with id '${req.params.id}'` });
    }
    return res.json(expense);
  });

  // DELETE /expenses/:id - remove an expense
  router.delete('/:id', (req, res) => {
    if (!store.delete(req.params.id)) {
      return res.status(404).json({ error: `No expense with id '${req.params.id}'` });
    }
    return res.status(204).end();
  });

  return router;
}

module.exports = { createExpensesRouter };
