# Quality report

Updated at the end of each card. Newest first.

## TAH-13 / M0.7 Database schema and seed data (2026-12-08)

| Acceptance criterion | How it is checked | Result |
|---|---|---|
| One command creates the tables and loads 3 routes and at least 12 trips across all three statuses | `npm run db:setup` against Supabase; PGlite seed tests | Pass: 3 routes, 15 trips (8 Completed, 4 Scheduled, 3 Cancelled) |
| The Admin and Viewer accounts exist, with passwords from environment variables | `db:setup` output; signing in as each with the `.env` passwords | Pass: both sign in; tokens (ES256) carry `app_metadata.role` = admin / viewer |
| The database refuses a negative amount and an unknown status | PGlite schema tests (8 refused cases) | Pass |
| A direct request with the public key cannot read or write trips | Live `GET`/`POST /rest/v1/trips` with the publishable key; PGlite test as the `anon` role | Pass: Supabase answers 503 (Data API off); with grants, RLS still hides all rows and refuses inserts |
| Running the command twice does not duplicate data | `db:setup` run three times; PGlite idempotency tests | Pass: identical counts, codes and totals; later runs skip the seed because the tables already hold data |

Automated tests: 32 in `db/` (PGlite), written and seen failing before the code. Four of them came
from the code review on PR #4: the trip-code counter never moves backwards, deleted seed trips stay
deleted, a route-name clash no longer fails the setup, and a failed rollback no longer hides the real error.
The seed totals in the tests were worked out by hand and matched the code on the first run.

## TAH-8 / M0.2 Repo scaffold (2026-12-08)

| Acceptance criterion | How it is checked | Result |
|---|---|---|
| A fresh clone starts the client and the API with one command | `npm ci` from the lockfile, then `npm run dev`; `/api/health` through the app's proxy | Pass: checked after a clean reinstall from the lockfile |
| The preview link loads the app and the app reaches the API | Vercel preview, then production | Pass: previews checked in a browser and with `vercel curl`; production checked without login |
| No secret in the repo | `gitleaks dir . --redact`; `git check-ignore` on `.env` | Pass: no leaks, `.env` ignored |
| Lint and type check run with one command and pass | `npm run check` (oxlint, tsc, Vitest) | Pass |

Automated tests: 2 (server, Vitest + Supertest), both written and seen failing before the code.

| Test | Covers |
|---|---|
| `GET /api/health` answers 200 `{ status: 'ok' }` | The API is up and mounted under `/api` |
| Unknown `/api` address answers 404 in the shared error shape | The error shape every endpoint will use |

Not tested yet, on purpose: client unit tests (placeholder page only; added with the first real screen),
browser tests (Playwright arrives with M1.7). The rendered "API: connected" text was not checked in a
browser; the request path it uses (`/api/health` through the proxy) was.

Conventions check (`conventions` frontend + backend):
- Frontend: PASS. Folder layout, tokens in `styles/tokens.css` with no raw colours elsewhere, `@/` imports.
  WARN accepted: no `public/og.jpg` (an internal sign-in-only app is not shared on social media).
- Backend: WARN accepted. Routes live in `src/routes/` (Express routers do the controllers' job);
  `src/services/` arrives with the first endpoint that has business logic. The entry point is start-up only.
