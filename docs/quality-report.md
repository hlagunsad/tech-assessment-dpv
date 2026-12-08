# Quality report

Updated at the end of each card. Newest first.

## Code review before release (2026-12-09)

Two review passes before promoting to staging: one over the Dashboard changes, then one over everything going to production (sign-in, roles, the Trips API and page, the Dashboard). Nine findings, all real. Eight are fixed, each with a test written first and seen failing. One is documented.

| Where | Finding | What was done | Test |
|---|---|---|---|
| Dashboard API | The totals and the per-route figures came from two statements, which can see two different moments, so the tiles and the chart could disagree by a trip | One statement now; the code comment and `architecture.md` that claimed "one connection" were wrong and are corrected | Counts statements per read (1); totals still sent with no routes |
| Dashboard API | Sums were cast to `numeric(14,2)`, which overflows (a 500) past about a trillion dollars | `round(…, 2)` instead, which has no ceiling | 10,001 maximum-value trips add up exactly |
| Dashboard chart | With amounts of a few dollars, the axis stepped by $0.50 and repeated labels ("$0, $1, $1…") | Whole-dollar steps only | The real chart rendered at a fixed size: labels never repeat; seed labels `$0 … $6,000` |
| Dashboard chart | A route name with a doubled space got a blank label line on a phone | Names split on any run of spaces | Unit test |
| Database pool | No `'error'` listener: when Supabase closed an idle connection, Node would throw and the API process would stop | The pool logs it and opens a new connection next time | Emitting the error no longer throws |
| Account check | If `/api/me` failed with anything but 401, an Admin silently got the Viewer's screens for the session | The signed-in pages show "We couldn't check your account." with the reason and Retry | Hook test; app test: Retry brings back the Admin screens |
| Error handler | A value the database refused was logged with the full Postgres error, which can hold the typed values, against the "values are never logged" rule | Only the error code, constraint and table are logged | No typed value in any log line |
| Add trip | Reopening after a failed route load showed the old error and Retry while a new request was already running | Each opening starts a fresh request and shows "Loading routes…" | Reopen test |
| Database TLS | The deployed API encrypts its database connection but doesn't verify the server's certificate (`DATABASE_CA_CERT` isn't set on Vercel) | The API now warns at start-up, as `db:setup` does; listed in the README's known limitations. The full fix ships Supabase's CA certificate with the API and sets it on Vercel, which needs a settings change | Warning tested; full fix not done |

Automated tests after the fixes: 342 (176 client, 134 server, 32 db).

## Dashboard: TAH-36 to TAH-44 (M3) (2026-12-09)

One pull request for the whole milestone: `GET /api/dashboard`, the five totals, the revenue and cost by route chart, and the process cards (design, review, states, logging, tests, regression, preview).

| Card | Criterion | How it is checked | Result |
|---|---|---|---|
| TAH-36 | Layout approved: five tiles and one chart | Screenshots at desktop and phone width | Approved by the user as built |
| TAH-36 | The screen has its own address | Tests; live | Pass |
| TAH-37 | The five numbers match the hand-worked seed totals | API test (`15`, `8`, `"11380.75"`, `"7402.75"`, `"3978.00"`); page test; live as both roles | Pass |
| TAH-37 | Scheduled and cancelled trips count in Total trips but add no money | API test: every completed trip set to Cancelled leaves 15 trips and `"0.00"` everywhere | Pass |
| TAH-37 | Profit equals revenue minus expenses to the cent | Exact `numeric` in SQL; API tests compare exact text | Pass |
| TAH-37 | After the Admin completes a trip, the totals include it on the next visit | API test (TRP-0012 adds exactly 1500.00 / 940.00 / 560.00); page test (fresh numbers on every visit); live: 9 completed, $12,880.75, $8,342.75, $4,538.00, then back to the seed totals after setting it to Scheduled again | Pass |
| TAH-37 | With no completed trips the money tiles show $0.00 | API and page tests | Pass |
| TAH-38 | One pair of columns per route, matching the seed | API test (per-route amounts); live: the columns are in proportion and the table matches | Pass |
| TAH-38 | A route with no completed trips still appears | API test (a new route with no trips at all is listed, in name order, at `"0.00"`); page test | Pass |
| TAH-38 | Hover or tap shows the exact USD value | Live: the tooltip shows the exact text from the API (Route C: $4,990.00 / $3,410.50) | Pass |
| TAH-38 | The two series are told apart by label as well as colour | Page test (legend "Revenue", "Operating cost"); the tooltip names each value | Pass |
| TAH-39 | Tiles and chart match the layout at phone and laptop width | Live at desktop width and 375 px | Pass, after the fix below |
| TAH-39 | The chart's values are available as text | "Show the numbers" table (page test; opened with the keyboard live); the chart itself takes focus and the arrow keys move the tooltip | Pass |
| TAH-40 | Placeholders, then values | Page test | Pass |
| TAH-40 | A failed load shows Retry instead of zeros | Page tests: no `$0.00` anywhere, and Retry shows the placeholders again | Pass |
| TAH-40 | With no trips at all, the dashboard says so and links to Trips | Page test | Pass |
| TAH-41 | One log line per request with its duration | API test; live log (`dashboard.loaded`, who, `ms`) | Pass |
| TAH-41 | A failed query is logged in full and the person sees a plain message | API test (table dropped → 500, plain message, full error in the server log) | Pass |
| TAH-42 | Each total checked against the seed; completing a trip moves them; cancelled and scheduled add nothing; both roles can load it | `server/test/dashboard.test.ts` (10 tests) | Pass |
| TAH-43 | Dashboard checks pass for both roles; earlier Trips and Sign In checks still pass | Live: Dashboard as Viewer and Admin, Trips filter, status change, Sign out, signed-out redirect | Pass |
| TAH-44 | The preview shows the dashboard | Preview build check after the push (signed-out responses only, as agreed) | See the PR |

Found by the live check, then fixed:
- Route names ran into each other at phone width. At 375 px each route gets about 76 px, and "University Express" needs about 105. Names now wrap by whole words to the room each route gets ("Route B" / "University" / "Express"). Tests were written first, and the fix was checked again at 375 px: about 25 px of space between neighbours.
- The test database hid a missing cast. PGlite returns `count(*)` as a number; node-postgres, which production uses, returns it as text. Removing `::int` failed no test. The server tests now read bigints as text, as production does, and removing the cast fails 4 tests. The live API sends the counts as numbers.

Checked by measuring: the two queries first ran at the same time, which was no faster against Supabase than one after the other (about 0.9 s either way on a cold connection, mostly opening it). The code review before release then showed that two statements can see two different moments, so the dashboard is now read in one statement (see the code review section above).

How it works:
- The server does every sum on exact `numeric`; the casts make counts numbers and every amount two-decimal text.
- The page fetches fresh numbers on every visit, so a status change made on Trips shows at once.
- The chart (Recharts) uses `Number()` only to draw column heights. Every value a person reads (tooltip, table, tiles) comes from the API's exact text.
- Colours are the `chart-1` and `chart-2` tokens checked in TAH-12. Text is never in a series colour.

Automated tests: 329 across all workspaces, 28 of them new: 10 in `server/`, 18 in `client/`. Each was written and seen failing first, and each new behaviour was then broken once on purpose (17 changes). Every change failed at least one test once the test database matched production.

Security check: clear to merge into `dev`.
- A read-only endpoint behind the default sign-in check; both roles may see it by design.
- The queries take no input; nothing is built from the request.
- A failed query gives a plain 500; log lines name who and how long, nothing else.
- Route names are shown as React text.
- New package: `recharts`. `npm audit` reports 0 vulnerabilities, and gitleaks found nothing in tracked files.

The live check made two writes, both on TRP-0012: set to Completed, then back to Scheduled. The row is exactly as seeded, so no reset was needed.

## Trips page: TAH-25, 26, 28, 29 (screens), with TAH-24, 30 and 31 (2026-12-09)

The second of the two Trips pull requests: the page, built on the API from the first.

| Card | Criterion (screen part) | How it is checked | Result |
|---|---|---|---|
| TAH-24 | Both layouts approved, including the Viewer's without the add and status controls | Screenshots as Admin and Viewer at desktop and phone width, plus the dialog showing errors | Approved by the user as built |
| TAH-24 | Trips has its own address and Add trip opens from it | Tests; live | Pass |
| TAH-25 | Every trip, newest date first, with all eight fields | Tests (column order, rows in the API's order); live: 15 trips, TRP-0015 (2026-12-19) first | Pass |
| TAH-25 | Revenue and operating cost as USD with two decimals | Tests (`$1,140.75`, `$0.00`, `$99,999,999.99` exactly); live | Pass |
| TAH-25 | A trip's date is the same as in the database, whatever the time zone | A test that runs in Hawaii time (UTC-10) and fails if the date goes through `new Date()` | Pass |
| TAH-25 | Both roles get the same rows | Tests; live as Admin and as Viewer | Pass |
| TAH-25 | "No trips yet" when there are none | Test | Pass |
| TAH-26 | Completed shows only completed trips; All shows everything again | Tests; live: Completed 8, Cancelled 3, All 15 | Pass |
| TAH-26 | The chosen status stays after a reload | Test (the status is read from the address); live reload of `?status=Completed` | Pass |
| TAH-26 | No match shows "No trips match this filter." with a way to clear it | Test | Pass |
| TAH-26 | A status outside the three, typed into the address | Test; live: `?status=Bogus` shows All and is never sent to the API (the API's 400 for it was checked in PR #12) | Pass |
| TAH-28 | A valid trip is saved, gets the next TRP code and appears without a reload | Tests (the exact body sent, the row in date order, the toast); live: TRP-0017, one POST (201) and no second request for the list | Pass |
| TAH-28 | Negative money, a missing date, route or driver, and fractional or negative passengers are refused next to the field | 18 form-rule tests and page tests; live: an empty driver and a revenue of -5 shown next to their fields, nothing sent, focus on the first bad field | Pass |
| TAH-28 | The server's field errors appear next to the fields | Test with a 400 that names fields; a field the form doesn't have goes to the form message | Pass |
| TAH-28 | A Viewer gets no Add trip button, and a Viewer's request sent by hand gets 403 | Tests; live as Viewer: no button, a hand-made POST got 403 | Pass |
| TAH-28 | Passengers, revenue and operating cost can each be 0 | Form-rule and page tests | Pass |
| TAH-29 | A new status shows on the row at once | Tests; live: TRP-0017 Scheduled → Completed → Scheduled, PATCH 200 each time | Pass |
| TAH-29 | If the save fails, the row goes back to its old status and a message says so | Tests, including a slow failed change on one row that must not undo a saved change on another | Pass |
| TAH-29 | A Viewer sees the status as a label only, and a Viewer's request sent by hand gets 403 | Tests; live as Viewer: labels only, a hand-made PATCH got 403 and the trip didn't change | Pass |
| TAH-30 | The table, filter and dialog match the approved layouts at phone and laptop widths | Live at full desktop width and at 375 px (the browser window would not resize to 1280, so the phone width ran in a 375 px frame) | Pass |
| TAH-30 | The table stays readable on a phone | Live at 375 px: the page doesn't scroll sideways; the table scrolls inside its card | Pass |
| TAH-30 | The dialog can be filled in and saved with the keyboard alone | Live: opened with Enter, each field reached with Tab, dropdowns worked with the arrow keys, saved with Enter | Pass |
| TAH-31 | Placeholder rows while loading, then the rows or the empty message | Tests | Pass |
| TAH-31 | If the trips cannot be loaded, a message with Retry replaces the table | Tests (a server error, and no network) | Pass |
| TAH-31 | Save shows it is busy and cannot be pressed twice | Test: "Saving…", disabled, and a second click or Enter sends nothing | Pass |
| TAH-31 | A 403 or an expired sign-in during a save shows a clear message | Tests: the server's own message for each, and "Could not reach the server…" when offline | Pass |

Found by the live check: after a status change, the keyboard focus dropped back to the start of the page. The row's control was disabled while saving, and a disabled button can't keep the focus. It is now read-only while saving instead: still in the Tab order, but nothing can be chosen. Two tests were written first, and the fix was checked again in Chrome.

How it works:
- `useTrips` keeps each answer with the request it belongs to. After a filter change the table shows placeholder rows, never the old rows under the new filter.
- Money is formatted from the exact text the API sends; it never goes through a floating-point number. Dates are shown as stored.
- The Add trip form uses react-hook-form with a zod copy of the server's basic rules (`lib/tripForm.ts`). The server checks everything again.
- A saved trip is put into the list where the server would sort it, so the list isn't fetched again. If the filter hides it, the toast says so.
- A status change shows at once. If it is refused, only that row goes back, so another row's saved change is never undone.

Automated tests: 151 in `client/` (72 new), 301 across all workspaces, each written and seen failing before the code. Each new behaviour was then broken once on purpose, 27 changes in all, such as showing the date through `new Date()` or reverting the whole list instead of one row. Every one of them failed at least one test. Two test-side changes:
- The test app now answers API calls by method and path, and has the toast area, as the real app does.
- Testing Library waits up to 3 seconds instead of 1. The first full-app render in a test file takes about 1.4 seconds when the files run in parallel.

Security check: clear to merge into `dev`.
- Hiding controls from a Viewer only shapes the screen; the API refuses Viewer writes (checked live again).
- Every value is shown as React text; there is no raw HTML.
- The `?status=` value is checked against the three statuses before it is sent, and trip ids are URL-encoded.
- Nothing typed into the form is logged.
- New packages: `react-hook-form`, `@hookform/resolvers` and `zod` (the server's version). `npm audit` reports 0 vulnerabilities, and gitleaks found no secrets in tracked files.

The live check against Supabase covered one fictional trip (TRP-0017: created, set to Completed, then back to Scheduled) and the Viewer's two refused writes. The server log named the Admin on each of the three writes and showed no typed values. The database was then put back to the 15 seed trips with `npm run db:reset -- --yes`, with the user's go-ahead. The next trip added will be TRP-0018.

Not covered yet: the browser test for TAH-33 (Playwright), and the page on the Vercel preview.

## Trips API: TAH-25, 26, 27, 28, 29 (back end), with TAH-32 and the API part of TAH-33 (2026-12-09)

The first of two Trips pull requests. This one is the API; the Trips page follows.

| Card | Criterion (API part) | How it is checked | Result |
|---|---|---|---|
| TAH-25 | Every trip, newest date first, with all eight fields | List test against the seed; live against Supabase | Pass: 15 trips live, TRP-0015 (2026-12-19) first, TRP-0001 last |
| TAH-25 | Money as two-decimal USD; the date the same as in the database | Test: exact strings for TRP-0010; live: `"1140.75"`, `"702.25"`, `"2026-12-02"` | Pass |
| TAH-25 | Both roles get the same rows | Test: Admin and Viewer responses identical | Pass |
| TAH-26 | Filtering by status returns only that status | Tests for each status against the seed (8 / 4 / 3); live: Completed → 8 | Pass |
| TAH-26 | A status outside the three, sent by hand, gets a clear 400 | Tests (unknown, wrong case, empty, repeated); live with `Bogus` | Pass: 400 naming `status` |
| TAH-27 | Every refusal has one shape; input errors name the fields | Tests across all endpoints; live: a trip with seven bad fields → all seven named | Pass |
| TAH-27 | A malformed body gets 400, not a server error | Existing tests (TAH-16), plus an array, no body, or a bare JSON string sent as a trip | Pass |
| TAH-27 | An unknown API address gets 404 in the same shape | Existing test (TAH-16) | Pass |
| TAH-27 | A bad value that reaches the database still gets a clean 400 | Tests: Postgres check, type, range and date errors → 400 with nothing internal in the response, full detail in the server log; other database failures stay 500 | Pass |
| TAH-28 | A valid trip is saved with the next TRP code | Tests; live: TRP-0016 created, then removed by `db:reset` | Pass |
| TAH-28 | Bad values sent straight to the API get 400 with per-field errors | One test per rule (25 cases), plus "every wrong field at once", unknown route, and extra fields such as `id` and `tripCode` | Pass |
| TAH-28 | A Viewer's request sent by hand gets 403 | Tests (no row created); live as Viewer | Pass |
| TAH-28 | Passengers, revenue and operating cost can each be 0 | Test | Pass |
| TAH-29 | Any status can move to any other | Tests; live: TRP-0016 Scheduled → Completed | Pass |
| TAH-29 | A bad status gets 400; an unknown trip gets 404 | Tests; live: unknown id → 404 | Pass |
| TAH-29 | A Viewer's request sent by hand gets 403 | Tests (row unchanged); live as Viewer | Pass |
| TAH-32 | One log line per created trip and per status change (who, which trip) | Tests; live server log | Pass |
| TAH-32 | One log line per refused input naming the fields | Tests; live: field names only, and none of the typed values appeared in the log | Pass |
| TAH-32 | A database error is logged in full and shown as a plain message | Tests | Pass |
| TAH-33 | Every rule has a test that sends the bad value and expects 400 with the field named | `trips-create.test.ts`, `trips-status.test.ts`, `trips-list.test.ts` | Pass |
| TAH-33 | List and filter tests check rows against the seed | They compare to `db/seed-data.ts` itself | Pass |
| TAH-33 | Tests reset the seed first, so they pass twice in a row | Each test rebuilds an in-process Postgres (PGlite) from `db/schema.sql` and the seed | Pass |

The screen halves of these cards come in the Trips page PR: the table, the filter, the Add trip form, the status control. So does TAH-33's browser test.

How it works:
- Rules are in `schemas/trip.ts` (zod 4), SQL in `services/tripsService.ts`, thin routers in `routes/`.
- Every value goes into SQL as a `$n` parameter. The only text placed into a query is a fixed list of columns.
- Money is checked as text (`^\d{1,8}(\.\d{1,2})?$`), so a float with rounding noise or an exponent is refused, never rounded.
- The date is turned into text by the database (`::text`); without that, node-postgres would make it a JavaScript `Date`.
- Writes are Admin-only, refused before the input is checked or the database is touched. The JSON body has already been read by then, because the app reads every signed-in request's body in one place (TAH-16).
- The API connects with the same SSL rules as `db:setup`. On Vercel it will use Supabase's transaction pooler, because the direct database host is IPv6-only.

Automated tests: 118 in `server/` (79 new), 229 across all workspaces, written and seen failing before the code. Each rule was also broken once on purpose:
- dropping the Admin check failed 2 tests
- allowing 3 decimals failed 1
- a non-strict body failed 1
- not naming an unknown route failed 1
- removing the date cast failed 6
- removing the database backstop failed 5
- ignoring the status filter failed 3

The money cast failed no test when removed. It was doing nothing, so it was taken out (see the AI log).

Security check (the main write surface): clear to merge into `dev`.
- Access control on writes, with a Viewer's write leaving no row.
- No SQL built from input.
- Server-side rules, with the database as a backstop.
- No mass assignment (`id` and `tripCode` refused).
- No internal detail in responses.
- Log lines that name fields but never values.
- New packages: `pg` and `zod`, plus `@electric-sql/pglite` for tests only. None run install scripts, `zod` has no dependencies, and `npm audit` reports 0 vulnerabilities. No secrets in the commit set (gitleaks).

Live check against Supabase: reads, filter, refusals, one fictional trip (created, then set to Completed) and the Viewer's 403s all behaved as above. The database was then put back to the 15 seed trips with `npm run db:reset -- --yes`, confirmed through the API. Because trip codes are never reused, the next trip added will be TRP-0017.

Not checked yet: the API on Vercel. It needs Supabase's pooler string as `DATABASE_URL` there.

## TAH-17 + TAH-18 + TAH-19 / M1.3–M1.5 Signed-in shell, design review, Sign In states (2026-12-08)

One branch for three cards: they change the same files (session handling, the top bar, Sign In).

| Acceptance criterion | How it is checked | Result |
|---|---|---|
| TAH-17: the top bar shows the signed-in email and the role | Top bar tests (Admin and Viewer); live as Admin | Pass: "admin@tech-assessment.com" and an "Admin" badge. The role shown comes from `/api/me`, not from the browser. On phones the email is hidden to fit, and the badge stays |
| TAH-17: Sign out returns to Sign In, and Back doesn't reveal data | Top bar test with page history; live: Trips, Sign out, then Back twice | Pass: Sign In each time, with no top bar or page content |
| TAH-17: `/trips` or `/dashboard` while signed out leads to Sign In | Route tests; live | Pass |
| TAH-17: an unknown address leads to the Dashboard | Route tests (signed in: Dashboard; signed out: then Sign In); live | Pass. `/` goes to the Dashboard too |
| TAH-19: the Sign in button is busy and can't be pressed twice | Page test: "Signing in…", disabled, `aria-busy`; Enter and a second click send nothing more | Pass |
| TAH-19: network off shows "Could not reach the server, try again" | Service test (Supabase's retryable fetch error, or a thrown fetch error, counts as "network"); page test | Pass in tests. Not tried live with the network off |
| TAH-19: an expired sign-in is told why at Sign In | Session tests (a sign-out event not caused by this tab's button; `/api/me` answering 401); live: a second tab signed out while the first showed the Dashboard | Pass: the first tab went to Sign In with "Your sign-in has expired. Please sign in again."; the tab that pressed Sign out showed no notice |
| TAH-18: Sign In and the top bar match the layout at phone and laptop width | Screenshots at 375 px and 1280 px | Pass after a fix: the first top bar didn't fit at 375 px (see the AI log). It's now two rows on phones and one row from the sm width up, with no sideways scroll |
| TAH-18: sign-in works with the keyboard alone, with a visible focus ring | Live: Tab goes Email → Password → Sign in; Enter on the button | Pass |

How it works:
- `AuthProvider` (`components/features/AuthProvider.tsx`) is the one place that follows the Supabase session, through `onAuthStateChange`, which also reports the stored session when the app starts. Pages read it with `useAuth()` (`hooks/useAuth.ts`).
- The callback only records the session; asking `/api/me` happens in a separate effect, because Supabase warns against calling back into it from inside the callback.
- `SignedInLayout` guards `/dashboard` and `/trips`. It shows nothing while the session is being checked, sends a signed-out visitor to `/login`, and otherwise shows the shell. The guard is for the person's experience only: the API checks every request (TAH-16).
- Sign out uses `scope: 'local'`, which ends only this browser's session. Supabase's default ends every session of the account, which would sign out a reviewer sharing a demo login. A local sign-out removes the session before contacting the server, so it works offline too.
- The TAH-12 component preview moved to `/kit`, which exists only while developing. The production bundle has no trace of it (checked in the built files).

Automated tests: 79 in `client/` (150 in all), written and seen failing before the code. Each new behaviour was also broken on purpose:
- removing the guard failed 5 tests
- a global sign-out failed 2
- never marking expiry failed 3
- a button that never disables failed 1

One protection, a second double-submit guard, failed no test when removed. It turned out to be unnecessary and was taken out (see the AI log).

Security check (session and guard surface): clear to merge into `dev`.
- The role comes from the server.
- The guard is the person's experience only; the API stays the gate.
- Sign-out is local only and leaves no account data in the app.
- `/kit` and its sample data are absent from the production build.
- No secret key, database URL or seed value is in the bundle.

Checks: `npm run check` (lint with no warnings, type check, 150 tests: 79 client, 39 server, 32 db); `npm audit` 0 vulnerabilities; gitleaks, no leaks in the files to be committed.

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
