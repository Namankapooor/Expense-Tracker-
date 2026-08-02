import { useEffect, useRef, useState } from 'react';

import { deleteExpense } from '../api.js';
import { formatAmount } from '../format.js';

export default function ExpenseList({ expenses, loading, category, onChanged, onError }) {
  if (loading && expenses.length === 0) {
    return <p className="empty">Loading…</p>;
  }

  if (expenses.length === 0) {
    return (
      <p className="empty">
        {category
          ? `No expenses in “${category}”.`
          : 'Nothing here yet. Add your first expense.'}
      </p>
    );
  }

  return (
    <ul className="expenses">
      {expenses.map((expense) => (
        <ExpenseRow key={expense.id} expense={expense} onChanged={onChanged} onError={onError} />
      ))}
    </ul>
  );
}

function ExpenseRow({ expense, onChanged, onError }) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const disarm = () => {
    clearTimeout(timer.current);
    setConfirming(false);
  };

  /**
   * Two-step delete: the first click arms the button, the second removes the
   * expense. Deliberately not `window.confirm` — a native modal blocks the page
   * and is awkward on mobile.
   */
  async function handleClick() {
    if (!confirming) {
      setConfirming(true);
      timer.current = setTimeout(() => setConfirming(false), 4000);
      return;
    }

    clearTimeout(timer.current);
    setDeleting(true);

    try {
      await deleteExpense(expense.id);
      onChanged();
    } catch (caught) {
      setDeleting(false);
      setConfirming(false);
      // A 404 means it is already gone — reloading is the honest response, not
      // an error message about a row that no longer exists.
      if (caught.status === 404) onChanged();
      else onError(caught);
    }
  }

  return (
    <li className="expense">
      <div className="expense-main">
        <div className="expense-title">{expense.title}</div>
        <div className="expense-meta">
          <span className="tag">{expense.category}</span>
          <span>{expense.date}</span>
        </div>
      </div>

      <span className="expense-amount">{formatAmount(expense.amount)}</span>

      <button
        type="button"
        className="delete"
        data-confirming={confirming ? 'true' : 'false'}
        disabled={deleting}
        onClick={handleClick}
        onBlur={disarm}
        aria-label={confirming ? `Confirm deleting ${expense.title}` : `Delete ${expense.title}`}
      >
        {confirming ? 'Confirm' : 'Delete'}
      </button>
    </li>
  );
}
