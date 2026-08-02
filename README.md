# Expense Tracker

A personal expense tracker in two independent halves:

- **`backend/`** — a REST API on Node.js and Express. Expenses are kept in memory and mirrored
  to a local JSON file (`backend/data/expenses.json`), so data survives a restart with no
  database to install.
- **`frontend/`** — a React single-page app built with Vite, talking to that API.

They have separate `package.json` files and separate dependency trees. Each can be run,
tested, and deployed without the other.

## Requirements

- Node.js 18 or newer (developed and tested on Node 22)
- npm

## Install

```bash
npm run install:all
```

Or install each half on its own: `npm --prefix backend install`, `npm --prefix frontend install`.

## Run it

```bash
npm run build   # compile the React app into frontend/dist
npm start       # serve the API and the built UI together
```

Then open <http://localhost:3000>. The Express app serves the built frontend, so the UI and the
API share one origin and there is no CORS setup to think about.

To use a different port or data file:

```bash
PORT=4000 EXPENSES_FILE=/tmp/expenses.json npm start
```

### Working on the frontend

For hot reload, run the two halves separately in two terminals:

```bash
npm run dev:api   # API on :3000, restarts on change
npm run dev:web   # Vite on :5173, proxies /expenses and /health to the API
```

Then open <http://localhost:5173>. The proxy means the client uses the same relative URLs in
both modes, so nothing has to know which one it is running under. If your API is not on
:3000, point the proxy at it: `API_URL=http://localhost:4000 npm run dev:web`.

## Run the tests

```bash
npm test
```

59 tests covering the HTTP endpoints, the aggregation logic, file persistence, and that the
built UI is served. The last group is skipped if `frontend/dist` does not exist, so run
`npm run build` first to exercise it.

## The UI

A single page: a form to add an expense, the running list with per-row delete, a category
filter, live totals, and the monthly breakdown as a small bar chart. It talks only to the
public API documented below — there are no private endpoints.

Server-side validation errors are displayed under the field they belong to rather than being
re-implemented in the browser, so the two can't drift apart. The client checks only that the
form is non-empty, to avoid a pointless round-trip.

## API

Base URL: `http://localhost:3000`

| Method   | Path                        | Description                                       |
| -------- | --------------------------- | ------------------------------------------------- |
| `POST`   | `/expenses`                 | Add an expense                                    |
| `GET`    | `/expenses`                 | List all expenses (optional `?category=`)         |
| `GET`    | `/expenses/:id`             | Fetch a single expense                            |
| `DELETE` | `/expenses/:id`             | Delete an expense                                 |
| `GET`    | `/expenses/summary`         | Total spend, overall and per category             |
| `GET`    | `/expenses/summary/monthly` | Per-month breakdown *(bonus)*                     |
| `GET`    | `/health`                   | Liveness check                                    |
| `GET`    | `/`                         | The browser UI                                    |
| `GET`    | `/api`                      | Lists the available endpoints                     |

### Expense shape

```json
{
  "id": "dbc72df2-7ad2-40c0-a87a-ec1c0d8929b5",
  "title": "Coffee",
  "amount": 4.5,
  "category": "Food",
  "date": "2026-08-01"
}
```

- `id` is a server-generated UUID — clients must not send one.
- `amount` must be a positive number with at most 2 decimal places.
- `date` is `YYYY-MM-DD` and defaults to today if omitted.
- `title` and `category` are trimmed and must not be blank.

### Add an expense

```bash
curl -X POST http://localhost:3000/expenses \
  -H 'Content-Type: application/json' \
  -d '{"title":"Coffee","amount":4.50,"category":"Food","date":"2026-08-01"}'
```

```json
{ "id": "dbc7...", "title": "Coffee", "amount": 4.5, "category": "Food", "date": "2026-08-01" }
```

Returns `201`, or `400` with a per-field list of problems:

```json
{
  "error": "Validation failed",
  "details": [
    { "field": "title", "message": "title must not be empty" },
    { "field": "amount", "message": "amount must be greater than 0" }
  ]
}
```

### View all expenses

```bash
curl http://localhost:3000/expenses
```

Returns an array, newest first.

### Filter by category

```bash
curl 'http://localhost:3000/expenses?category=Food'
```

Category matching is **case-insensitive** — `Food`, `food`, and `FOOD` are the same category.
An unknown category returns `200` with an empty array, not a 404.

### Totals

```bash
curl http://localhost:3000/expenses/summary
```

```json
{
  "total": 1216.75,
  "count": 3,
  "byCategory": {
    "Food": { "total": 16.75, "count": 2 },
    "Housing": { "total": 1200, "count": 1 }
  }
}
```

Add `?category=Food` to total a single category.

### Monthly summary (bonus)

```bash
curl http://localhost:3000/expenses/summary/monthly
```

```json
{
  "months": [
    {
      "month": "2026-08",
      "total": 1216.75,
      "count": 3,
      "byCategory": {
        "Food": { "total": 16.75, "count": 2 },
        "Housing": { "total": 1200, "count": 1 }
      }
    }
  ]
}
```

Most recent month first; also accepts `?category=`.

### Delete an expense

```bash
curl -X DELETE http://localhost:3000/expenses/<id>
```

Returns `204` with an empty body, or `404` if the id does not exist.

## Project layout

```
backend/
  src/
    server.js            # entry point: reads env config, starts listening
    app.js               # builds the Express app (store injected for testing)
    routes/expenses.js   # HTTP layer
    store.js             # in-memory list + atomic JSON file persistence
    summaries.js         # pure aggregation functions
    validation.js        # request body validation
    money.js             # cents <-> decimal helpers
  tests/
    expenses.api.test.js # endpoint behaviour, serving the built UI
    summaries.test.js    # totals, per-category, per-month
    store.test.js        # persistence, restart, corrupt files
frontend/
  index.html
  vite.config.js         # build output + dev proxy to the API
  src/
    main.jsx             # React entry point
    App.jsx              # layout and filter state
    api.js               # fetch wrapper, throws ApiError with `details`
    useExpenses.js       # loads list + summary + monthly for a category
    format.js            # amount and month formatting
    components/
      Totals.jsx
      ExpenseForm.jsx
      ExpenseList.jsx    # list + row, with the two-step delete
      MonthlyBreakdown.jsx
    styles.css
```

## Design notes

**Money is stored as integer cents.** Summing floats drifts — `0.1 + 0.2` is
`0.30000000000000004` — which surfaces the moment you total a list of expenses. Amounts are
converted to cents on the way in, summed as integers, and converted back to a decimal number
only when a response is serialised. There are tests covering this.

**Writes are atomic.** The store writes to a temp file and renames it over the target, so a
crash mid-write leaves the previous file intact rather than truncating it. A corrupt data file
raises an error on startup instead of silently starting empty.

**The store is injected into the app.** `createApp({ store })` lets the tests run against a
purely in-memory store, so the suite never reads or writes the real data file.

**`/expenses/summary` is registered before `/expenses/:id`**, otherwise Express would read
`summary` as an expense id and return a 404.

**Unknown fields are rejected.** Posting `{"amout": 5}` or a client-chosen `id` returns a 400
naming the field, rather than silently dropping the value.

**The two halves have separate dependency trees.** Not just tidiness — Jest 29 pins
`@babel/core` 7 while `@vitejs/plugin-react` wants 8, which is an unresolvable conflict in a
single `package.json`. Separate manifests make it a non-issue, and mean the API can be deployed
without React anywhere near it.

**The backend serves the frontend build, but does not require it.** `express.static` is only
mounted when `frontend/dist` exists, so the API is fully usable before the UI has been built.
The tests that check the UI is served skip themselves in that case rather than failing.

**The client re-uses the server's validation messages.** The browser only checks that the form
is non-empty; everything subtler — the 2-decimal limit, impossible calendar dates, unknown
fields — is left to the API, and its `details` array is rendered under the matching input. One
set of rules, one place to change them.

## Bonus implemented

Monthly summary endpoint (`GET /expenses/summary/monthly`).
