# FloodWatch

Flood monitoring and response prototype for the Software Construction PBL (MCS, NUST).
Design: see the Phase 2 report. Java (Spring Boot) backend + React/TypeScript frontend.

```
floodwatch/
├── .env            shared settings (API URLs, ports, Supabase keys) – never commit
├── .env.example    same file without secrets – safe to commit
├── supabase/       PostgreSQL schema.sql and seed.sql for Supabase
├── api/            Spring Boot 4.2, Java 17  (controller → service → integration / repository)
└── web/            React 19 + TypeScript + Vite + Tailwind CSS 4
```

## Project docs
- [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md) – demo script: who uses FloodWatch and how, scene by scene, with exact API calls
- [`docs/HANDOFF.md`](docs/HANDOFF.md) – what is built, every endpoint, what is left
- [`CODING_RULE.md`](CODING_RULE.md) – Java style, engineering and testing rules
- [`AGENT.md`](AGENT.md) – rules for AI agents and automation (no agent credit, no agent branch prefixes)
- [`docs/CONTEXT_AND_PLAN.md`](docs/CONTEXT_AND_PLAN.md) – product context and theming plan for the UI
- [`docs/CITY_AREA_SELECTOR.md`](docs/CITY_AREA_SELECTOR.md) – city/area selector coverage, attribution and limitations
- [`docs/MIGRATIONS.md`](docs/MIGRATIONS.md) – how the Supabase PostgreSQL schema and seed files are managed

## Run it (two terminals)

Backend – http://localhost:8090/api/health
```bash
cd api && ./mvnw spring-boot:run
```

Frontend – http://localhost:5173
```bash
cd web && npm install && npm run dev
```

Tests: `cd api && ./mvnw test`

Style check (must print 0 violations): `python3 scripts/check-style.py`

## Java code style
Every Java file follows the team rules, enforced by `scripts/check-style.py` and CI:
- PascalCase types and files, camelCase methods and variables, UPPER_SNAKE_CASE constants.
- Parameters: name on its own line, then `(`, parameters indented and grouped by type, then `) {`.
- Allman braces for `if`/`else`/`for`/`while`/`try`/`catch`/`finally`; declarations keep `{` on the same line.
- File header + Javadoc on every class, constructor and method; no `//` comments.
- 2 blank lines after the header, around class Javadoc and after every Javadoc; files end at the final `}`.

## What works now
| Feature | Status | Owner |
|---|---|---|
| 1. Dashboard (live Open-Meteo rain + GloFAS discharge, cache, sample fallback) | Working | Rehan / Faheem |
| 4. Shelter map (Leaflet + OSM, 93 Islamabad model schools, nearest first, Google/Apple Maps directions) | Working | Faheem |
| 7. Urdu / English safety info (RTL) | Working – Urdu needs a fluent review | Faheem |
| 2. Risk levels (RiskRule chain) | Working | Abdullah |
| 3. Alerts + browser notifications | Working | Abdullah / Faheem |
| 5. Incidents (state machine, Builder) – `IncidentStatus` done | Working | Ehtisham |
| 6. Relief & volunteers | Working | Ehtisham |
| Java JWT auth login, Resident sign-up and role-aware demo accounts | Working | Ehtisham |

## Storage
The backend persists all 12 tables in Supabase PostgreSQL via PostgREST (`/rest/v1`) when `SUPABASE_URL` and `SUPABASE_SERVICE_KEY` are set (run `supabase/schema.sql` and `supabase/seed.sql` once). When those settings are blank, it falls back to `InMemoryTableStorage`.

## Demo accounts
Sign in with email or username and password through the Java backend (`POST /api/auth/login` and `POST /api/auth/register`), backed by `public.users`. New public sign-ups always receive the `RESIDENT` role; administrators can create `RESPONDER` and `COORDINATOR` accounts from the Admin page.

| Email | Password | Role |
|---|---|---|
| resident1@example.com | resident1-demo | RESIDENT |
| responder1@example.com | responder1-demo | RESPONDER (team-01) |
| coordinator1@example.com | coordinator1-demo | COORDINATOR |
| admin1@example.com | admin1-demo | ADMIN |

The `example.com` addresses are confirmed demo identities and cannot receive email. The Java API verifies and signs HMAC JWTs using `AUTH_SECRET` (falling back to `SUPABASE_SERVICE_KEY` when blank) and uses `SUPABASE_SERVICE_KEY` only on the server. Public sign-ups are Residents; an Admin creates Responder and Coordinator accounts from **Admin → Users**.

## Notes
- Port 8090 is used because 8080 is often taken; change `SERVER_PORT` and `VITE_API_BASE_URL` in `.env` together.
- `VITE_DEMO_LOCATION` ("latitude,longitude", a house in H-11/4 by default) stands in for the phone's GPS during the demo. Leave it empty to use the browser's real location. Restart the web server after changing it.
- All weather/river/map APIs are free and keyless. Forecasts are educational only, not official warnings.
