import { useState } from 'react';

import ExpenseForm from './components/ExpenseForm.jsx';
import ExpenseList from './components/ExpenseList.jsx';
import MonthlyBreakdown from './components/MonthlyBreakdown.jsx';
import Totals from './components/Totals.jsx';
import { useExpenses } from './useExpenses.js';

export default function App() {
  const [category, setCategory] = useState('');
  const { expenses, summary, monthly, categories, error, loading, refresh } = useExpenses(category);

  // The selected category disappears when its last expense is deleted; fall back
  // to "all" rather than leaving a filter applied that matches nothing.
  if (category && !loading && !error && !categories.includes(category)) {
    setCategory('');
  }

  return (
    <div className="page">
      <header className="page-header">
        <h1>Expense Tracker</h1>
        <p className="subtitle">Every expense you have logged, and what it adds up to.</p>
      </header>

      {error && (
        <div className="banner" role="alert">
          {error}
        </div>
      )}

      <Totals summary={summary} />

      <div className="columns">
        <section className="card" aria-labelledby="add-heading">
          <h2 id="add-heading">Add an expense</h2>
          <ExpenseForm categories={categories} onCreated={refresh} />
        </section>

        <section className="card" aria-labelledby="list-heading">
          <div className="card-header">
            <h2 id="list-heading">Expenses</h2>
            <div className="filter">
              <label htmlFor="filter" className="sr-only">
                Filter by category
              </label>
              <select id="filter" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">All categories</option>
                {categories.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <ExpenseList
            expenses={expenses}
            loading={loading}
            category={category}
            onChanged={refresh}
            onError={() => refresh()}
          />
        </section>
      </div>

      <section className="card" aria-labelledby="months-heading">
        <h2 id="months-heading">By month</h2>
        <MonthlyBreakdown months={monthly.months} />
      </section>

      <footer className="page-footer">
        <span>
          Data is served from the API at <code>/expenses</code>.
        </span>
      </footer>
    </div>
  );
}
