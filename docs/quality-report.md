# Quality report

Updated at the end of each card. Newest first.

## TAH-8 / M0.2 Repo scaffold (2026-12-08)

| Acceptance criterion | How it is checked | Result |
|---|---|---|
| A fresh clone starts the client and the API with one command | `npm ci` from the lockfile, then `npm run dev`; `/api/health` through the app's proxy | Pass locally. Re-check from a real clone after the first push |
| The preview link loads the app and the app reaches the API | Vercel preview | Not started: needs the first push |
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
