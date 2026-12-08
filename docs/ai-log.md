# AI log

Running notes on where the AI coding assistant helped and where it got things wrong.
The README's AI section is written from this file. Add an entry whenever a suggestion is wrong,
out of date or needs a fix.

| Date | Where | What the AI got wrong or not quite right | How it was caught and fixed |
|---|---|---|---|
| 2026-12-08 | Planning: sign-in design | The first scope plan, written from the AI's memory, said to keep the Supabase "anon key" in the browser and verify tokens in Express without saying how. Checking the current Supabase docs before the architecture note showed the `anon` / `service_role` keys are being retired in early 2027 (replaced by publishable and secret keys), and that the shared-secret way to verify tokens is "no longer recommended". | The plan already said "check current Supabase docs at build time, not from memory". The architecture note now uses publishable / secret keys and verifies tokens against the project's public keys (JWKS) with `jose`. |
| 2026-12-08 | Scaffold: dev server check | After checking the dev servers, the AI stopped only the two processes listening on ports 3000 and 5173. The watcher processes that started them kept running and locked the `server/` folder, which made the rebuild's folder clean-up fail. | Found the leftover processes by command line and stopped them. The check now starts the dev servers as one process tree and stops the whole tree with `taskkill /T`, then confirms nothing is left. |
