# Seed data and its totals

`npm run db:setup` loads this fictional data (source: `db/seed-data.ts`). The totals were worked out
by hand and are checked by `db/test/seed.test.ts`. Later dashboard tests use the same numbers.

## Routes

| Route |
|---|
| Route A - Harbor Line |
| Route B - University Express |
| Route C - Airport Shuttle |

## Trips

| Code | Date | Route | Driver | Passengers | Revenue | Operating cost | Status |
|---|---|---|---|---|---|---|---|
| TRP-0001 | 2026-11-02 | A | Maya Torres | 34 | 1020.00 | 640.00 | Completed |
| TRP-0002 | 2026-11-04 | B | Daniel Okafor | 48 | 1440.00 | 910.00 | Completed |
| TRP-0003 | 2026-11-07 | C | Priya Raman | 12 | 1680.00 | 1150.00 | Completed |
| TRP-0004 | 2026-11-10 | A | Leo Brennan | 30 | 900.00 | 580.00 | Cancelled |
| TRP-0005 | 2026-11-13 | B | Aiko Sato | 52 | 1560.00 | 980.00 | Completed |
| TRP-0006 | 2026-11-18 | C | Maya Torres | 9 | 1350.00 | 1020.00 | Completed |
| TRP-0007 | 2026-11-21 | A | Daniel Okafor | 41 | 1230.00 | 760.00 | Completed |
| TRP-0008 | 2026-11-25 | B | Priya Raman | 45 | 1350.00 | 870.00 | Cancelled |
| TRP-0009 | 2026-11-28 | C | Leo Brennan | 14 | 1960.00 | 1240.50 | Completed |
| TRP-0010 | 2026-12-02 | A | Aiko Sato | 38 | 1140.75 | 702.25 | Completed |
| TRP-0011 | 2026-12-05 | C | Daniel Okafor | 11 | 1540.00 | 1100.00 | Cancelled |
| TRP-0012 | 2026-12-10 | B | Maya Torres | 50 | 1500.00 | 940.00 | Scheduled |
| TRP-0013 | 2026-12-12 | A | Priya Raman | 36 | 1080.00 | 690.00 | Scheduled |
| TRP-0014 | 2026-12-15 | C | Aiko Sato | 13 | 1820.00 | 1180.00 | Scheduled |
| TRP-0015 | 2026-12-19 | B | Leo Brennan | 47 | 1410.00 | 905.00 | Scheduled |

Cancelled and scheduled trips keep their planned amounts, so a dashboard that forgets the
"completed only" rule shows the wrong totals instead of the same ones.

## Totals

| Figure | Value |
|---|---|
| Total trips (every status) | 15 |
| Completed / Scheduled / Cancelled | 8 / 4 / 3 |
| Revenue, completed trips | 11380.75 |
| Operating cost, completed trips | 7402.75 |
| Profit, completed trips | 3978.00 |
| Profit margin (Phase 2) | 3978.00 / 11380.75 = 34.95% |
| Cancellation rate (Phase 2) | 3 / 15 = 20.0% |

| Route | Revenue (completed) | Operating cost (completed) |
|---|---|---|
| Route A - Harbor Line | 3390.75 | 2102.25 |
| Route B - University Express | 3000.00 | 1890.00 |
| Route C - Airport Shuttle | 4990.00 | 3410.50 |

The first trip added in the app gets code `TRP-0016`.
