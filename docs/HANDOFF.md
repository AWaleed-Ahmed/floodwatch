# FloodWatch – Handoff

Status as of **2026-11-23** (`main` after PR #11). **The frontend has moved on since then: section 9 describes the `optimization` branch (2026-12-04).** Read this first if you are picking the project up. Then read `AGENT.md` and `CODING_RULE.md` before you change anything, and `docs/CONTEXT_AND_PLAN.md` before any UI work.

FloodWatch is the Software Construction PBL project (MCS, NUST) of Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari and Faheem Ahmad Khan. It is a flood monitoring and response web app for Islamabad: the selectable areas are its 42 sectors (D-12 to I-16), each with live rain and modeled stream flow. It is an **educational prototype**, never an official warning service. Phase 2 and Phase 3 are both due **3 December 2026**.

## 1. Where things stand

| Area | State |
|---|---|
| Backend (`api/`) | PBL features, Java HMAC JWT verification (`JavaTokenService` / `AccessTokenVerifier`), role enforcement, admin account provisioning, support and Supabase PostgreSQL storage. |
| Frontend (`web/`) | React 19, Vite and Tailwind CSS 4. Email/username and password sign-in and Resident sign-up via Java `/api/auth/*`; Admin can create Responder and Coordinator accounts. The current UI includes dashboard, shelter, risk, alerts, incidents, relief and admin pages. |
| Storage | Supabase PostgreSQL (`public.*` tables via PostgREST `/rest/v1`) when `SUPABASE_URL` and `SUPABASE_SERVICE_KEY` are set; otherwise `InMemoryTableStorage`. |
| CI | GitHub Actions on every PR and on `main`: Java style check, `./mvnw test`, frontend type check and build. |
| Deployment | Not done yet (see section 6). |

## 2. Run it

```bash
cd api && ./mvnw spring-boot:run        # http://localhost:8090/api/health
cd web && npm install && npm run dev    # http://localhost:5173
cd api && ./mvnw test                   # all backend tests
python3 scripts/check-style.py          # must print "0 violations"
```

- Settings come from the root `.env`. It is ignored by git; copy `.env.example` to make one. The backend reads it through `spring.config.import`, and Vite only exposes variables that start with `VITE_`.
- The backend runs on **port 8090**, because 8080 was already taken on the development machine.
- Demo accounts are listed in `README.md` under "Demo accounts": `resident1`, `resident2`, `responder1`, `coordinator1` and `admin1`.
- To run without touching Supabase: `SUPABASE_URL= ./mvnw spring-boot:run` (uses `InMemoryTableStorage`).

## 3. Architecture

A hybrid of three styles: **client–server** (browser to API), **MVC** (React views, Spring controllers, Java models plus Supabase PostgreSQL tables) and **layered** inside the backend. Each layer only calls the one below it: `controller → service → integration / repository`.

| Package (`api/src/main/java/com/floodwatch/`) | Contents |
|---|---|
| `config` | `AppProperties` (all `floodwatch.*` settings), `HttpConfig` (shared RestClient with timeouts), `WebConfig` (CORS and the auth interceptor), `ClockConfig`, `RequestSizeFilter` (64 KB body limit) |
| `controller` | REST endpoints, request/response records, and `ApiExceptionHandler` with the single `ApiError` format |
| `service` | Business logic, grouped as `alerts/`, `incidents/`, `relief/`, `risk/` and `admin/`. Also `AuthService`, `FloodDataFacade`, `ShelterService`, `SupportService`, and the `ApiException` hierarchy (400/401/403/404/409/413/422/429/503) |
| `integration` | Open-Meteo adapters, caching proxies, `SampleDataProvider` and `JsonValidator` |
| `repository` | `SupabaseRepository<T>` plus one repository per entity; `TableStorage`, `SupabaseTableStorage`, `InMemoryTableStorage`; `StartupDataCheck` |
| `security` | `@RequiresRole`, `AuthInterceptor`, `BearerToken`, `CurrentUser`, `AccessTokenVerifier`, `JavaTokenService` |
| `model` | Records and enums (`Area`, `ForecastSeries`, `RiskAssessment`, `Alert`, `Incident`, `Supply`, ...) |

**Design patterns in the code** (these match the Phase 2 report):

| Pattern | Where |
|---|---|
| Facade | `FloodDataFacade` |
| Adapter | `OpenMeteoWeatherAdapter`, `OpenMeteoFloodAdapter`, `OpenMeteoFloodHistoryAdapter` |
| Proxy | `CachingWeatherProxy` and `CachingRiverProxy`, with the shared logic in `SeriesCache` |
| Chain of Responsibility | `RiskRule`, `HighDischargeRule`, `HeavyRainRule`, `BaselineDefaultRule` |
| Observer | `AlertService` with `AlertListener`; `IncidentService` with `IncidentListener` (`ReliefReleaseListener`) |
| Builder | `Incident.Builder` |
| Singleton | `TableStorage` (`SupabaseTableStorage` / `InMemoryTableStorage`) and every Spring bean |
| Repository | `Repository<T, ID>`, `SupabaseRepository<T>` |
| State machine | `IncidentStatus.canMoveTo` |

## 4. API (37 endpoints)

All JSON. Errors are always `{error, status, path, timestamp, details}`. Protected endpoints need `Authorization: Bearer <Supabase access token>`.

| Method | Path | Who |
|---|---|---|
| GET | `/api/health`, `/api/areas`, `/api/dashboard?areaId=`, `/api/shelters?areaId=`, `/api/support` | public |
| GET | `/api/risk?areaId=&date=`, `/api/risk/week?areaId=` | public |
| GET | `/api/auth/me` | any logged-in user |
| POST, GET, DELETE | `/api/subscriptions`, `/api/subscriptions/mine`, `/api/subscriptions/{id}` | RESIDENT, ADMIN |
| GET | `/api/alerts/mine?since=` | RESIDENT, ADMIN |
| GET | `/api/incidents?status=`, `/api/incidents/{id}`, `/api/teams` | RESPONDER, COORDINATOR, ADMIN |
| POST, PATCH | `/api/incidents`, `/api/incidents/{id}/status` | RESPONDER, ADMIN (a responder can change an assigned case only when it belongs to their own team) |
| GET, PATCH | `/api/incidents/mine`, `/api/incidents/{id}/progress` with `{progress: "ON_THE_WAY" or "ARRIVED", version}` | RESPONDER, own team only |
| GET | `/api/supplies`, `/api/allocations?incidentId=`, `/api/volunteers` (phone numbers hidden from responders) | RESPONDER, COORDINATOR, ADMIN |
| POST, PATCH | `/api/supplies`, `/api/supplies/{id}`, `/api/allocations`, `/api/allocations/{id}/deliver`, `/api/volunteers` | COORDINATOR, ADMIN |
| DELETE | `/api/supplies/{id}` | ADMIN |
| GET, PUT | `/api/admin/alert-rules`, `/api/admin/alert-rules/{areaId}` | ADMIN |
| POST | `/api/admin/alerts/demo` | ADMIN |
| POST | `/api/admin/users` | ADMIN (creates RESPONDER or COORDINATOR only) |
| POST, PUT, DELETE | `/api/admin/areas`, `/api/admin/areas/{id}`, `/api/admin/shelters`, `/api/admin/shelters/{id}` | ADMIN |

## 5. What has been done (PR history)

| PR | What |
|---|---|
| #1 | Team Java style applied everywhere, `scripts/check-style.py`, CI workflow |
| #2 | Shared error format, validation, 64 KB request limit, injectable `Clock`, a test profile that never touches Supabase |
| #3 | Supabase Auth email/password sign-in and Resident sign-up, server-verified JWT roles, Admin-created Responder and Coordinator accounts, and `@RequiresRole` |
| #5 | `docs/CONTEXT_AND_PLAN.md`, the theming context for the designer |
| #6 | Risk levels: monsoon baseline (median of positive flow from the last 5 complete Jul–Sep seasons, cached for 30 days), the rule chain, PKT day boundaries, and "never guess on sample or unavailable data" (replaced #4) |
| #7 | Alerts: subscriptions, a 15-minute scheduler with a 6 h cooldown and immediate escalation, DEMO alerts (1 per area per minute), 30-day retention, Observer listeners |
| #8 | Incidents: Builder, teams, the Open → Assigned → Resolved state machine, admin-only false-alarm resolve, optimistic locking (409), append-only history, the listener hook |
| #9 | Relief: supplies, allocations (reserve, deliver, release on resolve), atomic stock checks, undo of a half-finished write, a repair job for stuck reservations, phone privacy |
| #10 | Admin for shelters and areas (refusing to delete an area that is in use), `GET /api/support` with `SUPPORT_EMAIL` |
| #11 | Storage hardening: damaged files are reported and never overwritten, a startup data check, a 5 MB file cap, and retry after an outage |

Live checks were run against the real Open-Meteo APIs before each merge. (The areas moved from the Swat–Kabul corridor to the Islamabad sectors on 1 December 2026; see migration `0002_islamabad_sectors`.)

## 6. Remaining work

The core screens and Supabase-backed authentication are implemented. Remaining project work is deployment setup, keeping the Supabase Auth redirect allowlist and resident email delivery configured for each site, and preparing the Phase 3 report and screenshots.

**Testing extras:**
- JaCoCo coverage report.
- `api/requests.http`, with every endpoint and edge case ready for the VS Code REST Client extension (add it to the recommended extensions).
- A README section on running and testing.

**Deployment:**
1. Hosting: a Dockerfile for the backend on Render (or Railway), the frontend on Vercel, and CORS set to the Vercel domain.
2. Set `SUPABASE_URL` and `SUPABASE_SERVICE_KEY` (server-only; never expose the service key to the browser), plus optional `AUTH_SECRET` for signing Java JWTs (falls back to `SUPABASE_SERVICE_KEY` when blank).
3. Ensure `supabase/schema.sql` and `supabase/seed.sql` have been applied to your Supabase PostgreSQL project.

**Phase 3 report (due 3 Dec):** screenshots of every feature, a user manual (install, set up, run in the IDE and outside it), and the test results.

## 7. Known limitations (by design for a prototype)

- Supabase manages login sessions and refreshes tokens in the browser. A single backend instance is used.
- Notifications only arrive while the site is open (polling plus the browser Notifications API). There is no Web Push.
- Free hosting tiers sleep when idle, so the first request after a pause is slow.
- Risk levels are educational comparisons with the monsoon baseline, not official warnings.

## 8. Ownership (Phase 3)

| Member | Area |
|---|---|
| Abdullah Waleed Ahmed (509666) | Risk and alert rules, seed data, report integration |
| Muhammad Rehan Haider (508160) | Spring Boot, Open-Meteo integration, JUnit tests |
| Faheem Ahmad Khan (534662) | React pages, charts, map, notifications, Urdu/English |
| Syed Ehtisham Haider Bukhari (511754) | Storage, incidents, relief, auth, deployment, user manual |

## 9. Update 2026-12-04: the `optimization` branch

Branch `optimization`, pushed to `origin` and **not merged into `main` yet**: open a PR from it. It holds three commits on top of PR #22 (`4233df2` "Dash", `3393aa8` "Optimization Round 1" and `f71f15c` "Fix and optimization"). Frontend only; the backend is untouched. `npx tsc -b`, `npx vitest run` (43 tests) and `npx vite build` all pass in `web/`.

### What changed

**Look and layout**
- **Inner pages:** the left sidebar is gone. `AtlasHeader.tsx` is now one sticky top bar:
  - First row: the FloodWatch wordmark, the sector picker, weather, the EN/اردو button, Call 1122 and Log in.
  - Second row: the page links.
  - On phones the links fold into a dropdown behind a menu button.
  - The "Stay Safe" box is removed.
- **One colour palette:** the `--fw-*` tokens near the top of `web/src/index.css`, also used by the `--atlas-*` aliases. Slate greys for text and lines, teal `#0f766e` as the only accent. Amber and red are used only for Medium and High risk. Hard-coded blues and greens in the TSX files were replaced. Decorative waves, coloured glows and cards that lift on hover were removed.
- **Nav links:** hover gives dark text over a thin grey line; the current page gets teal text over a solid teal line.
- **Landing page menu** (`Landing/Component/Menu.tsx`): the black Menu pill opens a full-height white panel that slides in from the right edge, and the links slide in after it. The menu icon is "Menu alt 02" from coolicons (CC BY); the credit is in a comment above it, keep it.

**Urdu**
- A global `:lang(ur)` minimum line height and `letter-spacing: normal` in `index.css` stop Nastaliq from clipping or overlapping.
- **Switching language** (`web/src/lib/language.ts`): the Urdu strings and font are fetched before the switch (already on hover or focus of the button), then the page cross-fades with the View Transitions API.
- **Urdu strings** (`locales/ur.json`): a separate chunk loaded only when needed (`loadUrdu()` in `i18n.ts`). Someone who chose Urdu waits for it before the first render, so English never flashes.

**Speed on very slow connections (built for about 20 kbps)**
- **Loading screen in `web/index.html`** (about 4 KB gzipped, inline styles): the title, a working Call 1122 link, plain links to the main pages, and the **last flood risk saved on this device**, read from localStorage. It shows in Urdu if that was the last language. React replaces it once the app has loaded. After 5 s it says the connection is slow and to call 1122.
- **Nothing blocks the first paint:**
  - The main stylesheet is loaded non-blocking by the `nonBlockingCss` plugin in `vite.config.ts`, and `main.tsx` waits for it before rendering.
  - The web fonts are added from a script, and skipped on 2G or data saver until they are cached.
  - The Urdu font stylesheet is loaded only when Urdu is used (`loadUrduFontCss()` in `i18n.ts`).
- **Saved API data** (`web/src/api/client.ts`): public GET responses are kept in localStorage under `fw.api:<path>`.
  - Under 1 minute old: used without asking the server.
  - Older: shown if the server has not answered within 2.5 s.
  - Offline: used at once.
  - Identical requests in flight share one download.
  - Signed-in data is never stored.
  - Tests clear it with `clearApiCache()` in `src/test/setup.ts`.
- **Service worker** (`web/sw/sw.js`, written to `dist/sw.js` by the `serviceWorker` plugin in `vite.config.ts`, registered in `main.tsx` in production only):
  - Precaches the first screen.
  - Pages: the saved copy is shown at once and updated in the background.
  - `/assets/*`: cache first.
  - Fonts and images: kept after the first download.
  - It also contains the alert-notification click handler from `public/alerts-worker.js`; in production `useAlertNotifications` registers `sw.js` so there is only one worker.
- **Lighter:**
  - Dashboard photo: 840 KB down to 100 KB, plus a 32 KB phone size (`public/images/hero-banner-720.jpg`, chosen with `srcSet`).
  - On 2G or data saver (`lib/network.ts`) the photo and the landing WebGL terrain are skipped.
  - On good connections the dashboard code is fetched ahead once the browser is idle.

### localStorage keys

| Key | What |
|---|---|
| `floodwatch.lang` | `en` or `ur` |
| `floodwatch.areaId` | the sector the user picked |
| `fw.api:<path>` | saved public API responses (`{t, d}`) |
| `fw.fonts` | `1` once the web fonts have loaded, so slow connections may use them from the cache |

### Things to know

- **Windows commands:** in PowerShell 5.1 use `;`, not `&&`. Backend: `cd api; .\mvnw.cmd spring-boot:run`.
- **Smart App Control:** if `npm run build` fails because Smart App Control blocks rolldown's native binding, run `npm install --no-save --force @rolldown/binding-wasm32-wasi@<the same version as rolldown>` in `web/`.
- **Testing the production build:** `npm run preview` serves it on port 4173. The backend's CORS only allows 5173, so API calls fail there. Add the deployed origin, and 4173 if you want, to the backend's CORS list before deploying.
- **HTTPS:** the service worker only runs on HTTPS or localhost. It caches the app shell. If a deploy ever looks stale, unregister it in DevTools → Application → Service workers.
- **First visit is still large:** about 125 KB of gzipped JavaScript, mostly React, which is about 50 s at 20 kbps. The loading screen covers that wait. Swapping React for Preact was considered but not tried.
- **Old folder:** the old `frontend/` folder (build output and `node_modules` only) was deleted. `frontend/` and `.claude/` are in `.gitignore`.
- **Not re-checked in this pass:** the Risk, Alerts, Incidents, Relief, Admin, Help Request and Login pages were built in later PRs. This branch only recoloured them, so the frontend row in section 1 and the frontend list in section 6 are out of date.

## 10. City and area selectors

The area seed contains 512 named areas: 42 Islamabad sectors, 11 earlier city pilot centers, 176 Union Councils across Charsadda, Nowshera and Peshawar, and 283 named Union Councils across Dera Ismail Khan, Jhang, Muzaffargarh, Sukkur, Dadu and Hyderabad. The 44 boundary records without usable names are omitted. Experimental areas use automatic rainfall and modeled river-flow assessments where the GloFAS feed returns data; historical modeled-flow baselines are calculated when history is available. These estimates are preliminary and not locally calibrated, so automated alerts remain disabled for experimental areas. Coverage, river-name sources, dataset attribution and limitations are in [`CITY_AREA_SELECTOR.md`](CITY_AREA_SELECTOR.md).

No separate pilot page or historical map is included.
