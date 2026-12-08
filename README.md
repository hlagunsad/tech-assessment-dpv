# Transportation Operations Dashboard

A small web app for recording passenger trips and seeing what the completed ones earned.
React (Vite) client, Node.js + Express API, PostgreSQL on Supabase. All data is fictional.

> Work in progress. The steps below cover what exists so far.

Live: https://tech-assessment-dpv.vercel.app (production, deployed from `main`)

## Requirements

- Node.js 22 or newer (developed on 24)
- npm 10 or newer

## Run locally

```bash
npm install
cp .env.example .env   # then fill in the values from your Supabase project
npm run db:setup       # tables, sample data and the two test logins (safe to run again)
npm run dev            # API on http://localhost:3000, app on http://localhost:5173
```

`npm run db:setup` never deletes anything. It loads the sample data only into empty tables, so
running it again leaves your trips alone and only refreshes the two test logins. To start over
with only the sample data, run `npm run db:reset -- --yes`, which deletes every trip and route first.

In development the app forwards `/api` requests to the API, so both run as one site.

## Checks

```bash
npm run check   # lint + type check + tests
```

The database tests run on PGlite, a Postgres that runs inside the test process, so they never
touch Supabase. The sample data and its totals are in `docs/seed-totals.md`.

## Known limitations

- Signing out ends the session in the app, but a copied access token keeps working with the API
  until it expires (about an hour). The API checks tokens against Supabase's public keys instead
  of asking Supabase on every request.
- The browser keeps the sign-in session in `localStorage` (the Supabase client's default), so a
  cross-site scripting bug could read it. The app renders no raw HTML, which keeps that risk low.
- Repeated wrong passwords are slowed only by Supabase's own rate limit on sign-in; the app adds
  no lockout of its own.

## Layout

```
client/   React + Vite app
server/   Node.js + Express API, with its tests in server/test
db/       database schema, seed script and their tests
docs/     architecture notes and the AI log
```

Settings and environments (local, preview, production), and why each one is set the way it is:
`docs/environments.md`.
