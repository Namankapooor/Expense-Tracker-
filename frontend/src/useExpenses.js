import { useCallback, useEffect, useState } from 'react';

import { getMonthly, getSummary, listExpenses } from './api.js';

const EMPTY = {
  expenses: [],
  summary: { total: 0, count: 0, byCategory: {} },
  monthly: { months: [] },
  categories: [],
};

/**
 * Loads everything the page shows for the currently selected category.
 *
 * The list, totals and monthly breakdown all respect the filter, but the list of
 * categories offered in the dropdown comes from an *unfiltered* summary —
 * otherwise selecting "Food" would leave you with no way to select anything else.
 */
export function useExpenses(category) {
  const [data, setData] = useState(EMPTY);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (signal) => {
      try {
        const [expenses, summary, monthly, unfiltered] = await Promise.all([
          listExpenses(category),
          getSummary(category),
          getMonthly(category),
          category ? getSummary('') : null,
        ]);

        // Requests fired for a previous category can land after the current
        // ones; dropping them here stops the screen flicking back to stale data.
        if (signal?.aborted) return;

        setData({
          expenses,
          summary,
          monthly,
          categories: Object.keys((unfiltered ?? summary).byCategory).sort(),
        });
        setError(null);
      } catch (caught) {
        if (signal?.aborted) return;
        setError(caught.message);
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [category],
  );

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  /** Re-fetch after a mutation, without showing the loading state again. */
  const refresh = useCallback(() => load(), [load]);

  return { ...data, error, loading, refresh };
}
