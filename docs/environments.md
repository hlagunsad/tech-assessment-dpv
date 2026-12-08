# Environments and settings

Where each setting lives, why it is there, and what changed when. No values are written here, only
names: the values are in your local `.env` (never committed) and in the Vercel project settings.

## Where the app runs

| Environment | Built from | Address | Who can open it |
|---|---|---|---|
| Local | your working copy (`npm run dev`) | http://localhost:5173 (app), http://localhost:3000 (API) | you |
| Preview | every branch except `main` (`dev`, `staging`, `feature/…`) | a new `tech-assessment-…vercel.app` link per push | only people signed in to Vercel with access to the project (Vercel's Deployment Protection, on by default) |
| Production | `main` | https://tech-assessment-dpv.vercel.app | anyone |

There is **one** Supabase project and **one** database. Local, preview and production all read and
write the same trips, so anything added while testing shows up everywhere until it is removed.
`npm run db:reset -- --yes` puts back exactly the 15 seed trips (it deletes every trip first).

## Settings

| Name | Local `.env` | Vercel | Secret? | What it is for |
|---|---|---|---|---|
| `VITE_SUPABASE_URL` | yes | Preview, Production (Config) | no | The Supabase project address, for signing in from the browser |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | yes | Preview, Production (Config) | no, made for browsers | The browser-safe key used for signing in |
| `SUPABASE_URL` | yes | Preview, Production (Config) | no | Lets the API fetch Supabase's public signing keys and check who issued a token |
| `DATABASE_URL` | yes: the **direct** connection (port 5432) | Preview, Production (**Sensitive**): the **pooler** connection (port 6543) | **yes**, it holds the database password | The API's connection to Postgres |
| `DATABASE_POOLER_URL` | yes | not set | **yes** | Not read by the app. It is the copy of the pooler string that was given to Vercel as `DATABASE_URL` (see below) |
| `DATABASE_CA_CERT` | optional | not set | no | Path to Supabase's CA certificate. With it the database's identity is verified; without it the connection is encrypted but not verified |
| `SUPABASE_SECRET_KEY` | yes | not set | **yes** | Only for `npm run db:setup` / `db:reset`, to create the two test logins. The running app never has it |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_VIEWER_EMAIL`, `SEED_VIEWER_PASSWORD` | yes | not set | passwords **yes** | Only for the setup script, which creates or refreshes the two test logins |
| `PORT` | optional | not set | no | The local API port (3000 by default) |

`VITE_` values are built into the browser code at build time, so they must be set on Vercel *before*
a deployment builds; changing them later needs a new deployment. Everything else is read when the API starts.

## Why the deployed API uses a different `DATABASE_URL`

Supabase offers two ways into the same database:

- **Direct** (`db.<project-ref>.supabase.co`, port 5432). Fine from a laptop. But Supabase gives this
  address only an IPv6 internet address, and Vercel's functions connect out over IPv4, so the
  deployed API could not reach it.
- **Transaction pooler** (`aws-0-<region>.pooler.supabase.com`, port 6543, user `postgres.<project-ref>`).
  Reachable over IPv4, and better suited to Vercel, which starts many short-lived copies of the API:
  the pooler shares a few real database connections between them.

So locally `DATABASE_URL` stays the direct string, and on Vercel it is the pooler string. Same
database, same password. Before it was added, the pooler string was checked from this machine with
the API's own connection code: it connected, saw the 15 trips and 3 routes, and ran a query with a
`$1` parameter (some poolers have trouble with how node-postgres sends those; this one does not).

## If the database password changes

Update it in three places: `DATABASE_URL` and `DATABASE_POOLER_URL` in `.env`, and `DATABASE_URL` in
Vercel (Project settings → Environment Variables, or `vercel env rm` / `vercel env add` with
`--sensitive`). A Sensitive value cannot be read back from Vercel, only replaced.

## Change log

| Date | Change | Why | Card |
|---|---|---|---|
| 2026-12-08 | `SUPABASE_URL` added to Vercel (Preview, Production) | The API checks sign-in tokens against the project's public keys | TAH-16 |
| 2026-12-08 | `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` added to Vercel (Preview, Production), copied from `.env` and checked to match | Sign-in from the browser needs them built into the app | TAH-15 |
| 2026-12-09 | `DATABASE_POOLER_URL` added to `.env` | Holds Supabase's transaction pooler string for the deployed API | Trips API |
| 2026-12-09 | `DATABASE_URL` added to Vercel (Preview, Production) as **Sensitive**, set to the pooler string | The deployed API now reads trips from the database, and Vercel can only reach it through the pooler | Trips API |
