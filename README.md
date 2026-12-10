# Transportation Operations Dashboard

A small web app for a passenger-transport operator: record trips, change their status, and see what
the completed ones earned. React (Vite) client, Node.js + Express API, PostgreSQL on Supabase,
written in TypeScript. All data is fictional.

**Live demo:** https://tech-assessment-dpv.vercel.app

| Role | Can do |
|---|---|
| Admin | See the Dashboard and the trips; add a trip; change a trip's status |
| Viewer | See the Dashboard and the trips; nothing can be changed |

**Test logins** (one Admin, one Viewer) are in the submission email. Passwords are never committed;
the setup script reads them from `.env`.

## What's in it

- Trips: the eight fields from the brief in one table, newest first. Filter by status (kept in the
  address, so a filtered view survives a reload). Admins add trips in a dialog and change a status
  from each row. Every value is saved to and read from the database.
- Dashboard: total trips, completed trips, and revenue, operating expenses and profit for
  **completed trips only**, plus revenue and operating cost by route as a chart, with the exact
  numbers also available as a table.
- API: list trips (with an optional status filter), create a trip, change a status, the dashboard
  numbers. Input is checked on the server, with one plain message per wrong field.
- Roles checked on the server: every API request carries the sign-in token, and the API checks it
  and the role itself. Hiding buttons from a Viewer only shapes the screen.

## Run it locally

You need Node.js 22 or newer (developed on 24) and a free Supabase project.

### 1. Set up Supabase

1. Create a project at supabase.com.
2. **Project Settings → JWT Keys:** make sure the current signing key is an asymmetric one (ES256).
   If it only shows the legacy secret, click "Migrate JWT secret" and rotate to the new key. The API
   checks tokens against the project's public keys and refuses anything else.
3. Collect the values for `.env` (next step): the project URL and the publishable and secret keys
   from **Project Settings** (API Keys), and the database connection strings from the **Connect**
   button at the top of the dashboard.

### 2. Environment variables

```bash
cp .env.example .env
```

One `.env` at the repo root serves the client, the API and the setup script. `.env` is ignored by
git; never commit it.

| Variable | What it is | Where to find it | Secret | Read by |
|---|---|---|---|---|
| `VITE_SUPABASE_URL` | The project address (`https://<ref>.supabase.co`), for signing in from the browser | Project Settings, or the Connect dialog | no | client |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | The browser-safe key (`sb_publishable_…`) | Project Settings → API Keys | no | client |
| `SUPABASE_URL` | Same project address; the API uses it to fetch the public signing keys and check who issued a token | same as above | no | API |
| `DATABASE_URL` | Postgres connection string. Locally the **direct** connection (port 5432) | Connect → Direct connection | **yes** | API, setup script |
| `DATABASE_POOLER_URL` | The **transaction pooler** string (port 6543). Not read by the app; it is the value a deployed API needs as `DATABASE_URL` (see `docs/environments.md`) | Connect → Transaction pooler | **yes** | nothing locally |
| `DATABASE_CA_CERT` | Optional path to the database's CA certificate. With it the server's identity is checked; without it the connection is encrypted only | Database settings → SSL configuration | no | API, setup script |
| `PORT` | The local API port | `3000` | no | API |
| `SUPABASE_SECRET_KEY` | The secret key (`sb_secret_…`), used only to create the two test logins | Project Settings → API Keys | **yes** | setup script only |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | The Admin test login to create | you choose | password **yes** | setup script only |
| `SEED_VIEWER_EMAIL`, `SEED_VIEWER_PASSWORD` | The Viewer test login to create | you choose | password **yes** | setup script only |

The running app never holds the secret key: the API needs only `SUPABASE_URL` and `DATABASE_URL`.

### 3. Create the database and start the app

```bash
npm install
npm run db:setup   # tables, the sample data (3 routes, 15 trips) and the two test logins
npm run dev        # API on http://localhost:3000, app on http://localhost:5173
```

Open http://localhost:5173 and sign in with one of the two logins you put in `.env`.

`npm run db:setup` never deletes anything: it loads the sample data only into empty tables, so
running it again leaves your trips alone and only refreshes the two logins. To start over with
only the sample data, run `npm run db:reset -- --yes`, which deletes every trip and route first.
The sample data and its hand-worked totals are in `docs/seed-totals.md`.

In development Vite forwards `/api` to the API, so both run as one site with no CORS setup.

### 4. Checks

```bash
npm run check   # lint + type check + every test (db, server, client)
```

The database and API tests run on PGlite, a Postgres that runs inside the test process, with the
real schema and sample data. They never touch Supabase.

## Using AI

**Tools.** An AI coding assistant working in my terminal, with access to the repo, git and the
GitHub CLI, the Vercel CLI, my Jira board, and a browser for checking the running app. I directed
the work, read each change before it went in, and merged every pull request myself.

**Where it helped.**
- Turning the brief into a scope, a Jira board of user stories, and a short plan per card.
- The schema, the seed script and its hand-worked totals.
- The API: zod rules, the shared error shape, the SQL, logging.
- The screens: the design-system setup, the Trips page, the Add trip form, the Dashboard and chart.
- Tests for each piece, written before the code.
- Live checks: running the app in a browser as both roles, at phone width and with the keyboard.
- The docs: architecture notes, the environments table, this README.

**How I kept it honest.** The work went in small pull requests, one card at a time. Tests came first
and had to fail before the code was written. After each piece worked, every rule was broken once on
purpose to prove its test catches it; twice that showed a piece of code was doing nothing, and it
was removed. Each milestone was checked in the real app as both roles. Mistakes the assistant made
are logged in `docs/ai-log.md` (21 entries).

**One time it got it wrong.** The first seed script it wrote re-inserted the sample rows on every
run and reset the trip-code counter to the highest code left in the table, while its own comments
said the counter "never moves backwards" and the script "never undoes changes". Running
`db:setup` again would have brought back trips an Admin had deleted, and could have given a new
trip the code of a deleted one. The tests passed because none of them deleted anything first.
Code review on the pull request caught it. I added four failing tests first (delete then reseed,
the counter after a delete, a route-name clash, a rollback error), then changed the seed to load
only into empty tables and to only ever move the counter forward. What I took from it: a comment
is a claim, so write the test that would prove it wrong.

**How I tested before submitting.**
- Automated: 342 tests: 32 for the database and seed, 134 for the API (every validation rule, both
  roles, 401/403, the dashboard totals against the hand-worked seed totals), 176 for the screens.
- Break it once: each new behaviour was broken by hand once to watch its test fail.
- In the browser: after each milestone, as Admin and as Viewer, at desktop and phone width,
  including the keyboard. Completing a trip was checked to move the Dashboard by exactly that trip.
- By hand against the API: a Viewer's `POST` and `PATCH` sent with a real token get 403 and change
  nothing.
- Before submitting: a smoke test of the live link as both roles, and a run from a fresh clone
  using only this README.
- Code review: a review pass over all the code before release found nine problems (none gave wrong
  totals on normal data). Eight were fixed, each with a test first; the ninth is under known
  limitations.
- Secrets: gitleaks over the whole history.

## Technical summary

How I used AI and how I tested are under [Using AI](#using-ai) above.

### Architecture

```
Browser: React + Vite, Tailwind, shadcn/ui on Base UI, react-hook-form + zod, Recharts
  │  signs in with Supabase Auth (publishable key)
  │  calls /api/* with "Authorization: Bearer <access token>"
  ▼
Express API (one Vercel function in production)
  │  checks the token against Supabase's public keys (JWKS) and reads the role from app_metadata,
  │  on every request; writes need Admin. Input rules in zod. Plain SQL with pg, always parameterized.
  ▼
Supabase Postgres (through the transaction pooler in production)
     routes, trips; CHECK constraints behind the zod rules; row-level security on both tables with
     no policies, so the browser's public key cannot read them directly
```

| Folder | What's there |
|---|---|
| `client/` | React app: `pages/`, `components/` (kit in `ui/`), `hooks/`, `services/` (one function per API call), `lib/` |
| `server/` | Express API: `routes/` (thin), `services/` (the SQL), `schemas/` (zod rules), `auth/`, with tests in `server/test` |
| `db/` | `schema.sql`, the seed data and setup script, and their tests |
| `docs/` | Architecture, environments, quality report, AI log, seed totals |

### Decisions the brief left open

| Question | Decision | Why |
|---|---|---|
| Does Total trips count cancelled trips? | Yes, every status | The brief limits only the money figures to completed trips |
| Which status changes are allowed? | Any status to any other | An Admin can fix a mis-click; the Dashboard always follows the current status |
| Route: free text or a list? | A `routes` table and a dropdown | A typo would split one route into two bars on the chart |
| Driver: free text or a list? | Free text | The brief asks only for a name; a drivers module is out of scope |
| Trip ID | A UUID key, plus a readable code (`TRP-0001`) on screen | Safe keys, readable table; codes are never reused |
| Money | `numeric(10,2)` in Postgres, sent as exact text, summed in SQL | Totals add up to the cent; no floating point touches money |
| Can passengers be 0? | Yes, a whole number from 0 to 100 | A vehicle can run empty; fractions and negatives can't exist |
| Where is input checked? | zod on the server is the rule; database CHECK constraints are a backstop; the form copies the basics and shows the server's field errors | Only the server can be trusted |
| Where are the dashboard totals worked out? | One SQL statement on the server | Not summed in the browser, and the tiles and the chart always come from the same moment |
| Where does filtering happen? | On the server, `GET /api/trips?status=`, only the three statuses accepted | The brief puts getting the list on the backend |
| Test logins without committing passwords | The setup script reads them from `.env`; they're sent by email | The brief asks for logins and forbids committed passwords |
| Sign out | Ends the session in this browser only | The demo logins are shared; signing out everywhere would sign out other reviewers |
| Chart accessibility | A "Show the numbers" table under the chart | Every value can be read without hovering |

### Known limitations

- Signing out ends the session in the app, but a copied access token keeps working with the API
  until it expires (about an hour). The API checks tokens against Supabase's public keys instead of
  asking Supabase on every request.
- The browser keeps the session in `localStorage` (the Supabase client's default), so a cross-site
  scripting bug could read it. The app renders no raw HTML, which keeps that risk low.
- Repeated wrong passwords are slowed only by Supabase's own rate limit; the app adds no lockout.
- The deployed API's database connection is encrypted, but the API doesn't verify the database
  server's certificate, because `DATABASE_CA_CERT` isn't set on Vercel; it logs a warning at
  start-up. The fix is to ship Supabase's CA certificate with the API and point the setting at it.
- One Supabase database serves local, preview and production. Live checks that wrote data used one
  fictional trip and then reset the sample data.
- Trips can't be edited or deleted, and the list has no pagination (fine at this size).
- After a status change under a filter, the row stays until the next load, even if it no longer
  matches the filter.

### What I'd improve with more time

- Profit margin and cancellation rate on the Dashboard (planned; the seed values are already worked
  out: 34.95% and 20.0%).
- Browser tests (Playwright) for both roles, run in CI on every pull request.
- Edit and delete for trips, with a log of who changed what.
- Pagination, search and a date-range filter on Trips; CSV export.
- Separate databases for development, preview and production.
- Password reset, and drivers and vehicles as their own records.

## Docs

| File | What's in it |
|---|---|
| `docs/architecture.md` | Data model, sign-in and the role check, endpoints, the dashboard query |
| `docs/environments.md` | Every setting, where it is set (local, preview, production) and why, with a change log |
| `docs/quality-report.md` | Each card's acceptance criteria, how each was checked, and the result |
| `docs/ai-log.md` | Where the AI coding assistant helped and where it got things wrong |
| `docs/seed-totals.md` | The sample data and its hand-worked totals |
