/**
 * Thin wrapper over the Expense Tracker API.
 *
 * Paths are relative, so the same code works against the Vite dev server (which
 * proxies them to :3000) and against the built UI served by Express itself.
 */

/** Thrown for any non-2xx response; carries the API's `details` array. */
export class ApiError extends Error {
  constructor(message, { status, details = [] } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(path, options);
  } catch (cause) {
    throw new ApiError('Could not reach the server. Is it still running?', { cause });
  }

  if (response.status === 204) return null;

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(body?.error ?? `Request failed with ${response.status}`, {
      status: response.status,
      details: body?.details ?? [],
    });
  }

  return body;
}

const query = (category) => (category ? `?category=${encodeURIComponent(category)}` : '');

export const listExpenses = (category) => request(`/expenses${query(category)}`);
export const getSummary = (category) => request(`/expenses/summary${query(category)}`);
export const getMonthly = (category) => request(`/expenses/summary/monthly${query(category)}`);

export const createExpense = (expense) =>
  request('/expenses', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(expense),
  });

export const deleteExpense = (id) =>
  request(`/expenses/${encodeURIComponent(id)}`, { method: 'DELETE' });
