# Quality report

Updated at the end of each card. Newest first.

## TAH-15 / M1.1 Sign in with email and password (2026-12-08)

| Acceptance criterion | How it is checked | Result |
|---|---|---|
| The seeded Admin and the seeded Viewer can each sign in and land on the Dashboard | Page tests (success goes to `/dashboard`); live, signed in by hand with both seeded accounts | Pass: each landed on `/dashboard`, which showed "Signed in as … (admin)" and "(viewer)" from `GET /api/me` (200). The same request without the token answers 401, so the token is what the API accepted |
| A wrong email or password shows "Email or password is incorrect" without saying which | Service tests (every 400 from Supabase counts as wrong details); page tests (the same text for an unknown email and a wrong password); live with an account that doesn't exist | Pass: live, Supabase answered 400 and the page showed exactly that sentence |
| An empty email or password is caught before anything is sent | Page tests (empty, or spaces only); live with the network log open | Pass: "Enter your email." and "Enter your password." appear under the fields, and no request reached Supabase |
| There is no sign-up or reset link on the screen | Page test: no links at all | Pass |

How it works:
- `services/auth.ts` wraps `signInWithPassword` and reports only `ok`, `invalid` or `unexpected`. The page never sees Supabase's own error, so it can't say which field was wrong.
- `lib/supabase.ts` holds the browser client. It uses the publishable key only, and stops at start-up if either `VITE_` value is missing.
- `lib/api.ts` (`apiFetch`) adds the access token to every API call and turns the API's error shape into an `ApiError`.
- `/dashboard` is a placeholder until M3. It shows who `/api/me` says is signed in.

Automated tests: 20 new or rewritten in `client/` (55 in all), written and seen failing before the code. Three behaviours were also broken on purpose to prove the tests catch them:
- dropping the empty-field check failed 3 tests
- treating a refused sign-in as "unexpected" failed 2
- not trimming the email failed 1

Security check (OWASP, for the sign-in surface): clear to merge into `dev`.
- One message for every wrong-details case, so accounts can't be enumerated.
- The browser's own form submit is always cancelled and the form is POST, so a password never goes in the URL.
- Only fixed messages are shown, never raw provider errors.
- The role is display-only; the server decides every action (TAH-16). Navigation goes to a fixed `/dashboard` only.
- The production bundle holds the publishable key and no secret key, database URL or seed values. One `sb_secret_` match turned out to be supabase-js's own key-type check; the real secret key value is not in the bundle.
- Accepted for now, and in the README's known limitations: the session lives in `localStorage` (the supabase-js default), and repeated wrong passwords are slowed only by Supabase's own rate limit.
- For later cards: sign-out and route guards (TAH-17), sign-in logging (TAH-20), security headers such as a CSP (release cards).

Checks: `npm run check` (lint, type check, 126 tests: 55 client, 39 server, 32 db); `npm audit` 0 vulnerabilities; gitleaks, no leaks in the files to be committed.

Not checked yet: sign-in on the Vercel preview. It needs `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` set for the Preview and Production builds.

## TAH-14 / M1.0 Sign In screen design and skeleton (2026-12-08)

| Acceptance criterion | How it is checked | Result |
|---|---|---|
| The Sign In layout is approved | Screenshots at 375 px and 1280 px, and the running page, reviewed before the commit | Pass: approved as built, with the space above the button kept for TAH-15's message |
| The screen has its own URL and renders an empty skeleton | Route and page tests; Chrome | Pass: `/login` shows the app name, a "Sign in" heading, Email and Password fields with the right input types and autocomplete hints, an empty message area and the Sign in button. No links, no top bar. Works at 375 px (343 px card, no sideways scroll) and 1280 px (384 px card, centred) |

The layout is a centred form: one narrow column, the same at every width.

Router: `react-router` 8.5.3 in declarative mode (`BrowserRouter`, `Routes`, `Route`, `Navigate`). Version 8 needs React 19.2.7 or later and Node 22.22 or later. The repo has React 19.3.1, and Node 24 runs both locally and on Vercel. `react-router-dom` is gone in v8 and is not installed.

Routes:
- `/` shows the component preview
- `/login` shows Sign In
- any other address goes to `/`. TAH-17 points it at the Dashboard.

Automated tests: 7 new in `client/` (35 in all), written and seen failing before the code.

One test checks that the skeleton form can never put a password in the address: the page cancels the browser's own submit, and the form is POST. Its first version could not fail (see the AI log); it was rewritten, and shown to fail when the protection is removed. In Chrome, Enter and the button both left the address at `/login` with no query string.

Keyboard: Tab goes Email → Password → Sign in, with a visible focus ring. The accessibility tree reads "textbox Email", "textbox Password", "button Sign in".

`BrandMark`, the route icon with "Transport Ops", now lives in its own component, shared by the top bar and Sign In. The `AppShell` tests pass unchanged.

Checks:
- `npm run check`: lint, type check, 106 tests (35 client, 39 server, 32 db)
- `npm audit`: 0 vulnerabilities
- gitleaks: no leaks in the files to be committed
- no console warnings in Chrome

## TAH-12 / M0.6 Design system: one UI kit, tokens, layout shell (2026-12-08)

| Acceptance criterion | How it is checked | Result |
|---|---|---|
| Only one UI kit is installed | `npm ls` over the whole dependency tree | Pass: shadcn/ui on `@base-ui/react` 1.9.0. No Radix, MUI, Chakra, React Aria or Mantine anywhere in the tree. `shadcn` itself is a dev dependency (the CLI plus one CSS file read at build time) |
| The empty layout renders at phone and laptop widths | Chrome, with the app loaded in 375 px and 1280 px frames | Pass: no page-level horizontal scroll at either width. At 375 px the samples stack in one column and the table scrolls inside its own box. The top bar is 57 px at both widths |
| A sample table, dialog and toast render from the kit | Component tests (jsdom); Chrome by hand | Pass: the table shows its header and three rows with status badges. The dialog opens from the mouse and from the keyboard (Tab, Enter), traps focus, closes on Escape and gives focus back to its button. The toast appears. The select and a form field with an error work too. No console errors |

Automated tests: 28 in `client/` (new this card, written and seen failing before the code):
- the shell's top bar and content area
- each kit sample
- the token file

The token tests:
- turn the CSS's OKLCH colours into contrast ratios
- check every text pair reaches 4.5:1 and the chart colours reach 3:1
- fail if a raw colour appears anywhere outside `tokens.css`

The contrast maths was checked against known values first (black on white 21:1, `#737373` on white 4.74:1). To prove the dialog and select tests can fail, the samples were broken on purpose (a renamed dialog title, disabled select options), and both tests failed.

Decisions and differences from the shadcn defaults:
- `init` was run first in a throwaway copy of the client, and every file it wrote was read before anything went into the repo.
- Kept: shadcn's `cn` package, which replaces `clsx` + `tailwind-merge`. It is published by shadcn, has no dependencies and no install scripts.
- Dropped:
  - the Geist web font: the app uses the system font stack, so no font download
  - the dark theme and sidebar tokens: the brief asks for no dark mode. The `dark` variant is tied to a class the app never sets, so the kit's `dark:` styles stay off even when the computer is in dark mode
- No `baseUrl` in `tsconfig.json`, although the shadcn docs say to add it: TypeScript 7 removed it, and `paths` works without it.
- Lint: `react/only-export-components` is off for the generated `src/components/ui/` files only.
- Chart colours for M3 were checked with a palette validator. Revenue (blue) and cost (amber) stay distinct under colour-blindness simulation (worst case ΔE 26). The first amber was too light for 3:1 and was darkened (see the AI log).

Security: no auth, input or data surface in this card, so no OWASP review. `npm audit`: 0 vulnerabilities. gitleaks: no leaks in the files that would be committed or in the git history. The three hits in a whole-folder scan are the git-ignored local `.env` and `.vercel/.env.preview.local`.

Not checked yet: the Vercel preview build. It runs when the branch is pushed.

## TAH-16 / M1.2 Server-side role check on every request (2026-12-08)

| Acceptance criterion | How it is checked | Result |
|---|---|---|
| No sign-in → 401 with a "not signed in" message | Auth tests; live request without a token | Pass |
| A Viewer's write request → 403, nothing changes | Guard test: `requireAuth` + `requireRole('admin')` on a write route; the handler never runs for a Viewer | Pass. The real create and status endpoints (M2.4, M2.5) repeat this with the database row checked |
| The same request from the Admin succeeds | Same guard test | Pass |
| Expired or tampered token → 401 | Tests with real ES256 signatures: expired, payload edited to admin, foreign key, `alg: none`, HS256 with a guessed secret, wrong issuer, wrong audience. Live: a real Viewer token edited to admin, and one with a broken signature | Pass |
| The role cannot be changed from the browser | Test: role only in `user_metadata` → 403, both present → `app_metadata` wins. Live: the Viewer called `updateUser({ data: { role: 'admin' } })`; the refreshed token still said viewer and `/api/me` answered viewer | Pass (test value removed afterwards) |

Automated tests: 39 in `server/` (36 new or rewritten), written and seen failing before the code.
Eight came from the code review: real 4xx statuses kept (not 500), sign-in checked before the body is
read, an unusable published key treated as a server problem, `bearer` in any case, and a clear stop
for a malformed `SUPABASE_URL`.
The security check also caught a regression in this card: the new error handler answered a broken
JSON body with 500. It now answers 400 (413 when too large), with tests.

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
