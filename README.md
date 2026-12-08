# Transportation Operations Dashboard

A small web app for recording passenger trips and seeing what the completed ones earned.
React (Vite) client, Node.js + Express API, PostgreSQL on Supabase. All data is fictional.

> Work in progress. The steps below cover what exists so far.

## Requirements

- Node.js 22 or newer (developed on 24)
- npm 10 or newer

## Run locally

```bash
npm install
cp .env.example .env   # then fill in the values
npm run dev            # API on http://localhost:3000, app on http://localhost:5173
```

In development the app forwards `/api` requests to the API, so both run as one site.

## Checks

```bash
npm run check   # lint + type check + tests
```

## Layout

```
client/   React + Vite app
server/   Node.js + Express API, with its tests in server/test
db/       database schema and seed script
docs/     architecture notes and the AI log
```
