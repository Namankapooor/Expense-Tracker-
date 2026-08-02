import { useRef, useState } from 'react';

import { ApiError, createExpense } from '../api.js';

const BLANK = { title: '', amount: '', category: '', date: '' };

/**
 * Minimal pre-flight check, deliberately not a copy of the server's rules.
 *
 * The server re-validates everything and its messages are what get displayed;
 * this only catches the empty-form case so a new user's first interaction is not
 * a 400. Anything subtler — the 2-decimal limit, impossible calendar dates — is
 * left to the API so the two can't drift apart.
 */
function localErrors({ title, amount, category }) {
  const errors = {};
  if (title.trim() === '') errors.title = 'title must not be empty';
  if (amount === '') errors.amount = 'amount is required';
  else if (!(Number(amount) > 0)) errors.amount = 'amount must be greater than 0';
  if (category.trim() === '') errors.category = 'category must not be empty';
  return errors;
}

export default function ExpenseForm({ categories, onCreated }) {
  const [fields, setFields] = useState(BLANK);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const titleRef = useRef(null);

  const update = (name) => (event) => setFields((f) => ({ ...f, [name]: event.target.value }));

  async function handleSubmit(event) {
    event.preventDefault();

    const problems = localErrors(fields);
    if (Object.keys(problems).length > 0) {
      setErrors(problems);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      // The API rejects unknown and empty fields, so `date` is omitted entirely
      // when blank rather than sent as ''. The server then defaults it to today.
      await createExpense({
        title: fields.title.trim(),
        amount: Number(fields.amount),
        category: fields.category.trim(),
        ...(fields.date ? { date: fields.date } : {}),
      });

      setFields(BLANK);
      titleRef.current?.focus();
      onCreated();
    } catch (caught) {
      setErrors(toFieldErrors(caught));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Field
        label="Title"
        name="title"
        value={fields.title}
        error={errors.title}
        onChange={update('title')}
        inputRef={titleRef}
        maxLength={200}
      />

      <Field
        label="Amount"
        name="amount"
        type="number"
        step="0.01"
        min="0.01"
        inputMode="decimal"
        value={fields.amount}
        error={errors.amount}
        onChange={update('amount')}
      />

      <Field
        label="Category"
        name="category"
        value={fields.category}
        error={errors.category}
        onChange={update('category')}
        list="category-suggestions"
        maxLength={100}
      />
      {/* Suggests categories already in use, so casing stays consistent. */}
      <datalist id="category-suggestions">
        {categories.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      <Field
        label="Date"
        hint="defaults to today"
        name="date"
        type="date"
        value={fields.date}
        error={errors.date}
        onChange={update('date')}
      />

      {errors.form && <p className="field-error form-error">{errors.form}</p>}

      <button type="submit" className="primary" disabled={submitting}>
        {submitting ? 'Adding…' : 'Add expense'}
      </button>
    </form>
  );
}

function Field({ label, hint, name, error, inputRef, ...inputProps }) {
  return (
    <div className="field">
      <label htmlFor={name}>
        {label} {hint && <span className="hint">{hint}</span>}
      </label>
      <input
        id={name}
        name={name}
        ref={inputRef}
        autoComplete="off"
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? `${name}-error` : undefined}
        {...inputProps}
      />
      {error && (
        <p className="field-error" id={`${name}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

const FORM_FIELDS = new Set(['title', 'amount', 'category', 'date']);

/**
 * Turn an API failure into per-field messages.
 *
 * Validation `details` are keyed by field name; anything that does not match an
 * input on this form — an unknown-field rejection, say — is collected into a
 * form-level message so it is never silently swallowed.
 */
function toFieldErrors(caught) {
  if (!(caught instanceof ApiError) || caught.status !== 400) {
    return { form: caught.message };
  }

  const errors = {};
  const unplaced = [];

  for (const { field, message } of caught.details) {
    if (FORM_FIELDS.has(field)) errors[field] = message;
    else unplaced.push(`${field}: ${message}`);
  }

  if (unplaced.length > 0) errors.form = unplaced.join(', ');
  else if (Object.keys(errors).length === 0) errors.form = caught.message;

  return errors;
}
