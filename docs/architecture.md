# Architecture: Transportation Operations Dashboard

Jira: TAH-7 (storyboard card M0.1). Written 2026-12-08, before any code.
This note moves into the repo as `docs/architecture.md` when the repo exists, and the README's
architecture section is drawn from it.

## 1. Shape

```
Browser (React + Vite)
  │  signs in with Supabase Auth (publishable key) → gets an access token
  │  every API call: Authorization: Bearer <access token>
  ▼
Express API (/api/*)
  │  1. verify token (JWKS)  2. read role  3. allow/deny  4. validate input (zod)
  │  parameterized SQL through pg, using DATABASE_URL
  ▼
Supabase Postgres  (routes, trips; RLS on with no policies)
```

Only the API touches the trips data. The browser talks to Supabase for sign-in only.

## 2. Folder layout

```
/client                 Vite React app
  src/pages/            LoginPage, DashboardPage, TripsPage
  src/components/ui/    the generated kit (shadcn on Base UI): Table, Dialog, Select, Field, toast…
  src/components/layout/  AppShell, TopBar, SignedInLayout
  src/components/features/  AuthProvider, StatusBadge, TripsTable, StatusFilter, AddTripDialog, Notice, StatTile, RouteChart
  src/hooks/            useAuth, useTrips (loads the list, adds a saved trip, changes a status), useDashboard
  src/services/         auth.ts, trips.ts, dashboard.ts (one function per API call)
  src/lib/api.ts        fetch wrapper: adds the token, parses the shared error shape and its field errors
  src/lib/tripForm.ts   Add trip rules: a zod copy of the server's basics, run by react-hook-form
  src/lib/format.ts     money shown as USD, formatted from the exact text the API sends
  src/lib/chart.ts      route chart helpers: axis dollars, route names wrapped to fit
  src/lib/supabase.ts   Supabase client (publishable key, sign-in only)
/server                 Express API
  src/app.ts            builds the app (exported for tests, no listen())
  src/index.ts          listen()
  src/routes/           trips.ts, dashboard.ts, routes.ts, me.ts
  src/services/         tripsService.ts, dashboardService.ts  (SQL lives here)
  src/middleware/       auth.ts (verify + role), requireRole.ts, validate.ts, errorHandler.ts
  src/schemas/          trip.ts (zod rules; TypeScript types are inferred from them)
  src/db.ts             pg Pool + type parsers
  test/                 Vitest + Supertest
/db
  schema.sql            tables, constraints, sequence, indexes, RLS
  seed.ts               routes, trips, the two users
README.md  .env.example
```

One `npm run dev` at the root starts both apps; Vite forwards `/api` to Express, so no CORS in development.

**Forms (decided 2026-12-09):** the Add trip form uses react-hook-form with zod 4, the same zod version as the server. The client copies only the basic rules so mistakes show before sending; the server checks everything again and its field errors are shown next to the fields. Sign In stays plain React state: two fields didn't need a form library.

## 3. Data model

Matches the Entity-Table List in the storyboard.

### routes

| Column | Type | Rule |
|---|---|---|
| id | uuid | primary key, `default gen_random_uuid()` |
| name | text | not null, unique |
| created_at | timestamptz | not null, `default now()` |

### trips

| Column | Type | Rule |
|---|---|---|
| id | uuid | primary key, `default gen_random_uuid()` |
| trip_code | text | not null, unique, `default 'TRP-' || lpad(nextval('trip_code_seq')::text, 4, '0')` |
| trip_date | date | not null, indexed |
| route_id | uuid | not null, `references routes(id)`, indexed |
| driver_name | text | not null, `check (length(trim(driver_name)) between 1 and 100)` |
| passengers | integer | not null, `check (passengers between 0 and 100)` |
| revenue | numeric(10,2) | not null, `check (revenue >= 0)` |
| operating_cost | numeric(10,2) | not null, `check (operating_cost >= 0)` |
| status | text | not null, `default 'Scheduled'`, `check (status in ('Scheduled','Completed','Cancelled'))`, indexed |
| created_at | timestamptz | not null, `default now()` |

Choices:
- **Status is `text` + `CHECK`, not a Postgres enum.** Same protection, and the allowed list reads in one line next to the zod rule.
- **Passenger cap is 100.** A sanity limit for a road vehicle, not a business rule; the README says so.
- **Money is `numeric(10,2)`**, so the largest amount is 99,999,999.99.
- **The Supabase Data API is turned off** (project setting, chosen 2026-12-08). The browser uses Supabase for sign-in only, so the publishable key has no route to the tables.
- **Row-level security is on for both tables with no policies, as a second lock.** If the Data API were ever turned back on, the `anon`/`authenticated` roles would still see nothing. Express connects with `DATABASE_URL` as the table owner, which RLS does not restrict.

The users live in Supabase's `auth.users`; the app has no user table. The role is `app_metadata.role` (`admin` or `viewer`).

## 4. Sign-in and the role check

Confirmed against the Supabase docs on 2026-12-08:

| Fact | Source |
|---|---|
| Verify access tokens against the project's JWKS, or with `supabase.auth.getClaims()`; don't hand-roll crypto. | [JWTs](https://supabase.com/docs/guides/auth/jwts) |
| JWKS URL: `https://<project-ref>.supabase.co/auth/v1/.well-known/jwks.json`. It returns keys only for asymmetric signing keys (ES256 or RS256). | [JWTs](https://supabase.com/docs/guides/auth/jwts), [Signing keys](https://supabase.com/docs/guides/auth/signing-keys) |
| The legacy HS256 JWT secret is "No longer recommended. Available for backward compatibility." On a project still on it, verify by calling `GET /auth/v1/user` instead. | [Signing keys](https://supabase.com/docs/guides/auth/signing-keys), [JWTs](https://supabase.com/docs/guides/auth/jwts) |
| `anon` / `service_role` keys are being deprecated in early 2027. Use the publishable key (`sb_publishable_…`) in the browser and the secret key (`sb_secret_…`) on servers only. | [API keys](https://supabase.com/docs/guides/api/api-keys) |
| Users cannot change their own `app_metadata`; a server sets it with the secret key via `auth.admin.updateUserById()`. Users can edit `user_metadata`, so a role must never live there. | [Managing user data](https://supabase.com/docs/guides/auth/managing-user-data) |
| `app_metadata` is listed as an optional access-token claim. | [JWT fields](https://supabase.com/docs/guides/auth/jwt-fields) |

How Express does it:

1. When the Supabase project is created, make sure it uses an **asymmetric (ES256) signing key**. If it shows only the legacy secret, click "Migrate JWT secret" on the JWT signing keys page and rotate to the new key.
2. `src/auth/middleware.ts` reads `Authorization: Bearer <token>` and calls `verifyToken(token)` from `src/auth/verify-token.ts`. That function uses `jose`: `createRemoteJWKSet(JWKS_URL)` and `jwtVerify(token, jwks, { issuer: '<SUPABASE_URL>/auth/v1', audience: 'authenticated', algorithms: ['ES256'] })`. Only ES256 is accepted, so a token cannot pick `none` or HS256.
3. Missing, malformed, expired or badly signed token → **401**.
4. Role = `payload.app_metadata.role`. Anything other than `admin` or `viewer`, including a missing value, → **403** (deny by default).
5. `req.user = { id: payload.sub, email: payload.email, role }`.
6. `requireRole('admin')` guards the two write routes.

`verifyToken` is passed into `buildApp({ verifyToken })`. The tests generate their own ES256 key pair and sign tokens with it, so the real `jwtVerify` path runs against expired, forged, foreign-key, `alg: none` and HS256 tokens without calling Supabase.

**Default deny.** Every `/api` route except `/api/health` sits behind `requireAuth`. A route added later is protected unless someone deliberately puts it above that line. Writes add `requireRole('admin')`.

**Known limit.** Checking signatures locally cannot see a sign-out or a deleted user until the token expires (about an hour). Supabase recommends this trade-off over calling the Auth server on every request.

*Confirmed live in TAH-13 and TAH-16:* this project signs with ES256, tokens carry `app_metadata.role`, and a Viewer who writes `role: admin` into `user_metadata` is still a Viewer to the API.

**Proven with real tokens (TAH-13, TAH-16):** this project's access tokens carry `app_metadata.role`, so no Custom Access Token Hook or per-request lookup is needed.

The seed script sets roles with `auth.admin.updateUserById(id, { app_metadata: { role } })` and the secret key. That key is needed only by the seed script. The running API needs `SUPABASE_URL` (for JWKS) and `DATABASE_URL`, so the API never holds the secret key.

## 5. Endpoints

Every failure returns one shape: `{ "error": { "code": "...", "message": "...", "fields": { "<field>": "<reason>" } } }`. `fields` is present only for validation errors.

| Method + path | Who | Success | Failures |
|---|---|---|---|
| `POST /auth/v1/token?grant_type=password` (Supabase, not Express) | anyone | 200 + session | 400 wrong email or password |
| `GET /api/me` | admin, viewer | 200 `{ email, role }` | 401, 403 |
| `GET /api/trips?status=` | admin, viewer | 200 `{ trips: [...] }`, newest date first | 400 `VALIDATION_ERROR` (unknown status), 401, 403 |
| `POST /api/trips` | admin | 201 `{ trip }` | 400 `VALIDATION_ERROR` with `fields`, 401, 403 |
| `PATCH /api/trips/:id/status` | admin | 200 `{ trip }` | 400 (bad status or id isn't a uuid), 401, 403, 404 `NOT_FOUND` |
| `GET /api/dashboard` | admin, viewer | 200 totals + `byRoute` | 401, 403 |
| `GET /api/routes` | admin, viewer | 200 `{ routes: [...] }` sorted by name | 401, 403 |
| any other `/api/*` | — | — | 401 when signed out (does not reveal which addresses exist), 404 `NOT_FOUND` when signed in |
| a body that is not valid JSON / too large | — | — | 400 / 413 `VALIDATION_ERROR` |
| any unexpected error | — | — | 500 `INTERNAL`, plain message, full detail only in the server log |

Codes: `VALIDATION_ERROR` 400 (413 for an oversized body), `UNAUTHENTICATED` 401, `FORBIDDEN` 403, `NOT_FOUND` 404, `INTERNAL` 500.

### Create-trip rules (zod, `schemas/trip.ts`)

| Field | Rule |
|---|---|
| tripDate | `YYYY-MM-DD` and a real calendar date |
| routeId | uuid; an id not in `routes` gives a 400 on `routeId`, from the foreign-key error |
| driverName | trimmed, 1 to 100 characters |
| passengers | whole number, 0 to 100 |
| revenue, operatingCost | number, 0 or more, at most 2 decimals, at most 99,999,999.99 |
| status | optional, one of the three; default `Scheduled` |

Unknown extra fields are rejected (`.strict()`), so a request cannot set `id` or `trip_code`.
A Postgres `CHECK` or foreign-key violation that gets past zod is mapped to a 400, never a 500.

### Money and dates over the wire

- **Money travels as strings with two decimals** (`"1250.00"`). All sums happen in SQL on `numeric`; the client only formats. No floating-point arithmetic touches money.
- **Dates travel as plain `YYYY-MM-DD` strings.** `db.ts` sets the pg type parser for `date` (OID 1082) to return the raw string, so no time-zone shift happens.
- pg returns `numeric` as strings by default, which the money rule relies on. A test covers both.

### Dashboard query (`services/dashboardService.ts`, built in M3)

```sql
select
  count(*)::int                                                   as "totalTrips",
  (count(*) filter (where status = 'Completed'))::int             as "completedTrips",
  coalesce(sum(revenue)        filter (where status = 'Completed'), 0)::numeric(14, 2) as "revenue",
  coalesce(sum(operating_cost) filter (where status = 'Completed'), 0)::numeric(14, 2) as "expenses",
  (coalesce(sum(revenue)        filter (where status = 'Completed'), 0)
   - coalesce(sum(operating_cost) filter (where status = 'Completed'), 0))::numeric(14, 2) as "profit"
from trips;

-- chart: every route appears, even with no completed trips
select r.id as "routeId", r.name as "routeName",
       coalesce(sum(t.revenue)        filter (where t.status = 'Completed'), 0)::numeric(14, 2) as "revenue",
       coalesce(sum(t.operating_cost) filter (where t.status = 'Completed'), 0)::numeric(14, 2) as "operatingCost"
from routes r
left join trips t on t.route_id = r.id
group by r.id, r.name
order by r.name;
```

`GET /api/dashboard` sends `{ totals, byRoute }` from these two statements. Three details matter:
- `count(*)` is a `bigint`, which node-postgres returns as text; `::int` makes it a number. (PGlite returns a number either way, so the server tests parse bigints as text to match production.)
- `coalesce(sum(…), 0)` is a bare `0` when nothing matches; `::numeric(14,2)` makes every amount two-decimal text (`"0.00"`).
- The statements run one after the other on one connection. Sending them together took a second connection and measured no faster against Supabase (about 0.9 s either way when the connection is cold).

## 6. Environment variables

| Variable | Used by | Secret? |
|---|---|---|
| `VITE_SUPABASE_URL` | client | no |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | client | no (safe in the browser) |
| `SUPABASE_URL` | server (JWKS, issuer check) | no |
| `DATABASE_URL` | server, seed | **yes** |
| `SUPABASE_SECRET_KEY` | seed only | **yes** |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_VIEWER_EMAIL`, `SEED_VIEWER_PASSWORD` | seed only | passwords **yes** |

`.env` is git-ignored from the first commit; `.env.example` lists every name with no values.
On Vercel the API uses Supabase's transaction pooler (port 6543) as `DATABASE_URL`, because the direct
database host is IPv6-only and Vercel's functions connect over IPv4. Every setting, where it is set and
why, plus a dated log of changes: `docs/environments.md`.

## 7. Open points for later cards

| Point | Card |
|---|---|
| Prove `app_metadata.role` is in a real access token | M1.2 |
| Confirm the project uses an ES256 signing key | M0.2 / HT-2 |
| Write down the seed totals the dashboard tests expect | M0.4 |
| Confirm `auth.admin.createUser` accepts `app_metadata`; otherwise create the user, then `updateUserById` | M0.7 |
