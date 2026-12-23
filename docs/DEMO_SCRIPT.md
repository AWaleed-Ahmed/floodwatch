# FloodWatch – Demo Script and MVP Walkthrough

This is the script for the Phase 3 demonstration (due **3 December 2026**). It shows, with exact steps, how real people use FloodWatch during a flood:
- a resident who **asks for help**;
- the **control room** that checks incidents and sends the closest rescue team;
- the **relief coordinator** who sends supplies;
- the **rescue team** that checks the app, follows the route to the person and closes the case.

It also lists what the MVP contains, how to run the demo, and what to fall back on if something fails.

> FloodWatch is an educational prototype. It does not dispatch real rescue teams or issue official warnings. Every forecast points to the PMD Flood Forecasting Division and Rescue 1122.

**How to read the status marks**

| Mark | Meaning |
|---|---|
| ✅ Page | Works today in the browser (`web/`) |

---

## 1. What the MVP contains

| # | Feature | What a person can do | Status |
|---|---|---|---|
| 1 | Flood monitoring dashboard | Opens on your sector with one plain answer (today's level and what to do), the next 7 days as coloured chips, daily rain bars, the nearest shelter, and raw values in Technical details | ✅ Page |
| 2 | Forecast and risk | See today's and the next 6 days' risk (Low/Medium/High or Unknown) with a plain-language reason and a link to PMD FFD | ✅ Page |
| 3 | Area alerts | Follow an area and its risk threshold, review unread alerts in the inbox, and optionally receive browser notifications. Admins can send a labelled DEMO alert | ✅ Page |
| 4 | Shelter map | Finds the user, shows the 3 nearest government model schools on a map coloured by status, all 93 across Islamabad, and opens the route in Google Maps or Apple Maps | ✅ Page |
| 5 | Incident tracking | Log an incident, assign a team, resolve it, with a full history; two people can't overwrite each other | ✅ Page |
| 6 | Relief and volunteers | Track stock, reserve supplies for an incident, mark them delivered; unused supplies return automatically when the incident closes; volunteer phones are visible to coordinators and admins | ✅ Page |
| 7 | Urdu and English safety info | Switch the whole site between English and Urdu (right-to-left) and read flood safety steps | ✅ Page |
| – | Login and roles | Four demo accounts in `public.users`; each signed-in page and action checks the Java JWT role | ✅ Page |
| – | Call 1122 and Contact us | "Call 1122" buttons in the menu and on Safety; "Need immediate help? Contact us" on the landing page, which emails mrfaheem010@gmail.com | ✅ Page |
| – | **Request help** | A resident sends a practice help request with their location; it becomes a new incident for staff | ✅ Page (section 5) |

## 2. The cast

Each staff member and the resident in the story uses a seeded demo account in `public.users`. The passwords are in `README.md` under "Demo accounts". Open **one browser window or profile per role**, so each stays logged in at the same time.

| Character | Who they are | Account | Role |
|---|---|---|---|
| **Bilal** | Lives beside a nullah in sector E-11, Islamabad, with his family | `resident1@example.com` | RESIDENT |
| **Nadia** | Lives in sector I-10; has no FloodWatch account and phones 1122 instead | (none, she is a Visitor) | – |
| **Control room (Sana)** | Rescue 1122 control room operator: logs calls, checks incidents, sends teams, sends DEMO alerts | `admin1@example.com` | ADMIN |
| **Usman** | Member of **Rescue Team Margalla** (`team-01`, D, E and F sectors), out in the field with a phone | `responder1@example.com` | RESPONDER |
| **Hina** | Relief coordinator who manages stock (water, food, blankets, tents, first-aid kits) | `coordinator1@example.com` | COORDINATOR |

Suggested presenters (one team member each): Faheem plays Bilal (resident screens), Ehtisham plays the control room and Usman (incidents), Abdullah plays Hina and narrates the risk and alert logic, and Rehan runs the backend and Appendix A calls.

## 3. Before the demo (checklist, 15 minutes before)

1. **Confirm Supabase config:** verify `SUPABASE_URL` and `SUPABASE_SERVICE_KEY` are set in `.env` (and `supabase/schema.sql` + `supabase/seed.sql` are loaded in Supabase PostgreSQL).
2. **Start the backend** against Supabase PostgreSQL, with the scheduler off so no real alert appears mid-demo:
   ```bash
   cd api && ALERT_SCHEDULER_ENABLED=false ./mvnw spring-boot:run
   ```
   On Windows, run this PowerShell equivalent from the repository root:
   ```powershell
   $env:ALERT_SCHEDULER_ENABLED = 'false'
   Set-Location api
   .\mvnw.cmd spring-boot:run
   ```
   Check http://localhost:8090/api/health for `"status":"UP"` and `Supabase PostgreSQL` in `storage`.
3. **Start the frontend:**
   ```bash
   cd web && npm run dev
   ```
   Then open http://localhost:5173.
4. **Browser profiles:** use a separate browser profile for each signed-in role.
   - Window A: Bilal (`resident1@example.com`). Enable notifications from **Alerts** in a supported desktop browser on localhost or on a supported HTTPS deployment. For a phone opening the dev server over plain Wi-Fi HTTP, show the inbox instead. [Secure contexts for service workers](https://www.w3.org/TR/service-workers/#secure-context)
   - Window B: control room (`admin1@example.com`).
   - Window C: Usman (`responder1@example.com`), on the presenter’s computer or on a phone that can already reach the demo site.
   - Window D: Hina (`coordinator1@example.com`).
5. **Internet:** live Open-Meteo data needs internet. Check the data badges before presenting. Saved forecasts are labeled **CACHED**. Sources without a usable saved forecast fall back to **SAMPLE**.
6. **Check the risk before presenting:** open E-11's forecast and note the level and explanation shown on the day. The alert scene uses a DEMO alert so it can run whatever the forecast says.

---

## 4. The story, scene by scene (about 12 minutes)

### Scene 1 – Bilal checks his area (Feature 1) ✅ Page
**Who:** Bilal, at home in E-11. **Goal:** see whether the river is rising.

1. Bilal opens FloodWatch on his phone. The landing page shows the FloodWatch wordmark, the menu, "Call 1122" and "Need immediate help? Contact us".
2. He opens **Dashboard** and picks sector **E-11** (on the presenter's laptop it opens on H-11, the demo location).
3. He sees, in plain words:
   - a location bar ("H-11, Islamabad · Using your location") with the sector picker;
   - a current-conditions panel: the level badge, one sentence such as "**Low risk** today, **high risk** on Sunday", what to do ("Get ready now…"), when the forecast was updated, and three readings: rain today, chance of rain, stream level in words (Below normal / Normal / Above normal);
   - the next 7 days as coloured day cards with each day's rain; tapping a day (try Sunday) switches the panel to that day, and **Back to today** returns;
   - the nearest shelter with **Directions**, and a short list: Find a shelter, Safety steps, Request help, Get alerts.
4. He opens **Technical details** to show the raw numbers: stream flow and typical monsoon flow in m³/s, the ratio, rain in mm, the Open-Meteo and GloFAS sources, the update time and the rule that sets the level.

**Behind it:** `GET /api/risk/week?areaId=e-11` and `GET /api/dashboard?areaId=e-11`

**Say:** "Every number shows where it came from and how fresh it is. If the weather service is down, FloodWatch shows a saved copy or clearly marked sample data. It never pretends."

### Scene 2 – Bilal looks at the risk (Feature 2) ✅ Page
**Goal:** understand whether to worry.

1. Bilal opens **Risk** for E-11 and today's date.
2. He reads the risk, reason, and data badge, then finds the link to official PMD FFD bulletins. With low modeled flow, the explanation may read *"River flow is 0.2× the normal monsoon level, below the warning levels."*
3. He selects another day in the 7-day forecast and checks its assessment. The levels depend on the available forecast. Saved forecasts are labeled **CACHED**.

**Behind it:** `GET /api/risk?areaId=e-11` and `GET /api/risk/week?areaId=e-11`

**Say:** "Normal is the median river flow of the last five monsoon seasons. HIGH means more than twice that. MEDIUM means more than 1.3 times, or over 50 mm of rain in a day. Risk is Unknown when reliable river flow is missing, or when flow is available but both the monsoon baseline and reliable rainfall are missing."

### Scene 3 – Bilal subscribes, and the control room sends a DEMO alert (Feature 3) ✅ Page
**Goal:** show that Bilal is warned without watching the app.

1. Bilal logs in (Window A), opens **Alerts**, selects E-11, and taps **Follow area**. To show a pop-up on a supported device, he also taps **Enable browser notifications** and grants permission.
2. Sana (control room, Window B) opens **Admin → Demo alerts** and sends a **HIGH** demo alert for E-11.
3. Bilal can tap **Refresh inbox** to see the demo alert immediately, or wait for the next automatic refresh. If browser notifications are enabled, a pop-up can also appear while FloodWatch is open and he is signed in. He taps **Mark as read** to clear the unread indicator on that browser.
4. **Edge case:** Sana presses "Send demo" again straight away and gets *"A demo alert was already sent for this area in the last minute."* (HTTP 429).

**Behind it:** `POST /api/subscriptions`, `POST /api/admin/alerts/demo` and `GET /api/alerts/mine` (polled every 60 s)

**Say:** "In real use, a check runs every 15 minutes. It alerts when risk reaches the area's level, waits 6 hours before repeating, but alerts at once if risk jumps from MEDIUM to HIGH. Sample data can never trigger an alert."

### Scene 4 – Two ways to ask for help
#### 4a. Bilal requests help in the app ✅ Page
**Goal:** the water has reached Bilal's door, and his family of 5 needs to get out.

1. Bilal taps **Request help** (the menu and the dashboard both have it).
2. He taps **Use my location** to fill in his coordinates. Without GPS, he drops a pin on the map or enters coordinates.
3. He enters: **People: 5**, **Need: Rescue**, **Note:** *"Water at the door, two children and an elderly father."* He can optionally add a phone number for the team.
4. He taps **Send help request**. The app confirms it received the practice request and shows **Received**. The page includes a direct **Call 1122** action for a real emergency.

**Behind it:** `POST /api/help-requests` creates an OPEN incident marked as a resident request. `GET /api/help-requests/mine` returns the signed-in resident's tracking summary.

#### 4b. Nadia phones 1122 ✅ Page
**Goal:** Nadia, in sector I-10, has no app and the road outside her house is flooded.

1. Nadia finds **Call 1122** at the top of **Safety Info**. During the demo, point out the link without placing a call.
2. Sana (control room) takes the call, opens **Incidents → New incident** and enters:
   - **Title:** *Flooded road outside house, I-10*
   - **Type:** Flooded road
   - **Location:** enter the coordinates of the landmark Nadia describes (33.6480, 73.0370)
   - **Description:** *"Caller Nadia, water knee-deep, road to main bazaar cut off."*
3. She saves. The incident appears as **OPEN**, version 1, with its history *"Opened by Admin One"*.

**Behind it:** `POST /api/incidents`

**Say:** "Both ways end in the same place: one incident list the control room works from."

### Scene 5 – The control room sends the closest team (Feature 5) ✅ Page
**Who:** Sana. **Goal:** get the nearest team to each person.

1. Sana opens **Incidents** with the filter set to **Open**. She sees two cases: Bilal's (E-11) and Nadia's (I-10).
2. She finds **Bilal's incident** and opens **Directions** to check the destination beside the nullah in E-11.
3. She **chooses the closest team by judgement**: Rescue Team Margalla (`team-01`), which covers the D, E and F sectors. The app does not calculate distance (see section 6). She taps **Assign → Rescue Team Margalla**. The status becomes **ASSIGNED**, version 2.
4. For **Nadia's incident** she assigns **Rescue Team South** (`team-03`, I sectors).
5. **Edge case (two dispatchers):** a second operator still has Bilal's incident open at version 1 and tries to assign Rescue Team Central. They get *"This incident was changed by someone else. Reload and try again."* (HTTP 409). Nothing is overwritten.
6. **Edge case (false alarm):** only an admin can close an OPEN incident straight away as a false alarm. A responder trying this gets 403.

**Behind it:** `GET /api/incidents?status=OPEN`, `GET /api/teams` and `PATCH /api/incidents/{id}/status` with `{status, teamId, version}`

### Scene 6 – Hina sends supplies (Feature 6) ✅ Page
**Who:** Hina, relief coordinator. **Goal:** make sure the team carries what the family needs.

1. Hina opens **Relief**, sees the stock (water 5000 L, food 800 packs, blankets 600, tents 120, first-aid kits 90), and picks Bilal's incident (ASSIGNED).
2. She reserves **20 blankets**, **200 litres of water** and **2 first-aid kits**. Each becomes a **RESERVED** allocation, and the stock goes down at once (blankets 600 → 580).
3. **Edge case:** she tries 500 tents and sees *"Only 120 pcs of Tents left."* (HTTP 422).
4. **Edge case:** supplies can't go to an OPEN or RESOLVED incident (HTTP 422). The incident must have a team first.

**Behind it:** `GET /api/supplies` and `POST /api/allocations` with `{supplyId, incidentId, quantity}`

**Say:** "The stock check and the reservation happen in one locked step, so two coordinators can't both take the last blankets."

### Scene 7 – Usman checks the app and takes the route to Bilal ✅ Page
**Who:** Usman, Rescue Team Margalla, on his phone. **Goal:** know where to go and what to carry.

1. Usman logs in (Window C) and opens **My cases**, which lists only his own team's cases. Bilal's case is there, with its place pinned on a map. A case assigned while the page is open appears by itself within about 15 seconds.
2. He opens it and reads the note, *"5 people, two children and an elderly father"*, the time it was reported and its history.
3. He taps **Directions** and picks Google Maps or Apple Maps, which opens with the incident's coordinates filled in.
4. He checks **Supplies to bring**: 20 blankets, 200 L of water and 2 first-aid kits, all RESERVED. That tells him what to load.
5. He taps **On my way**. The case stays ASSIGNED, and Bilal's request page now says **Team on the way**.

**Behind it:** `GET /api/incidents/mine`, `GET /api/allocations?incidentId=`, `GET /api/supplies` and `PATCH /api/incidents/{id}/progress` with `{progress: "ON_THE_WAY", version}`

### Scene 8 – Arrival, delivery and closing the case ✅ Page
1. The team reaches Bilal's family, Usman taps **Arrived**, and they move them to the nearest shelter, **Islamabad Model College for Girls F-11/3**.
2. Hina marks the **blankets** and **water** as **DELIVERED**. The first-aid kits weren't needed.
3. Usman taps **Resolved** and confirms. The status becomes **RESOLVED**, version 5, and the history now reads Opened → Assigned (Team Margalla) → On my way → Arrived → Resolved.
4. **Automatic:** the **2 first-aid kits** that were never delivered go **back into stock** (88 → 90) without anyone doing it. A resolved incident is final, and any further change gets 409.

**Behind it:** `PATCH /api/allocations/{id}/deliver` and `PATCH /api/incidents/{id}/status` with `{status: "RESOLVED", version}`

**Say:** "Nothing reserved is ever lost. If saving fails halfway, the change is undone, and a background check every 10 minutes returns any supplies left reserved on closed incidents."

### Scene 9 – After the flood: shelters, safety and Urdu ✅ Page
1. Before the scene, the admin sets **Federal Government Model School I-10/2** to **Open** on the Admin page (Shelters, sector I-10, **Set status**).
   The presenter opens **Shelters**. The header shows **Near H-11**: the demo location (`VITE_DEMO_LOCATION`, a house in H-11/4) stands in for the phone's GPS, and the page switches to H-11 by itself. The map shows **You** and the three nearest schools as numbered pins, coloured by status, with their distance from you. The I-10/2 school shows **Open · updated a few minutes ago**; the others show **Not confirmed**. Tick **Open only** to keep just the open one. Tap **Directions**, then **Google Maps** or **Apple Maps**: the route opens from your location to the school. Switch to **All Islamabad (93)** to see every school, grouped into numbered bubbles that split as you zoom in, and a searchable list by sector (try "G-9"). Open **Technical details** on a card to show the coordinates, the OpenStreetMap source and how the distance is worked out. FloodWatch has no live road closure feed.
2. They switch the site to **اردو**. The page turns right-to-left, and **Safety Info** shows what to do during, before, and after a flood, plus direct links to Rescue 1122, shelters, official PMD bulletins, and NDMA guidance.
3. At the bottom of the landing page, **"Need immediate help? Contact us"** opens an email to the support address.

### Scene 10 – Safe by design (optional, 1 minute)
- **Wrong role:** Bilal opens `/incidents` directly and sees *"Your account does not have access to this page."* A resident calling the incidents API receives HTTP 403.
- **Outage:** point both `OPEN_METEO_FORECAST_URL` and `OPEN_METEO_FLOOD_URL` at an unavailable local address and restart with a fresh scratch data directory. With no saved forecasts, the dashboard shows **SAMPLE** and risk shows **Unknown**.

---

## 5. Request help

| Item | Behaviour |
|---|---|
| Who | A logged-in RESIDENT |
| Input | Location (GPS, or a pin inside Pakistan), people count (1–50), need (Rescue, Medical, Food and water, Shelter), note (up to 500 characters), optional contact phone |
| Result | A new OPEN incident, type `RESCUE_NEEDED` (or the matching type), title "Help request – N people", marked as a citizen request, so it appears on the control room's Incidents list |
| Resident sees | A practice confirmation and a status that follows the incident: Received (OPEN), Team assigned (ASSIGNED), Closed (RESOLVED). Assignment records a staff decision and does not report team movement. |
| Limits | One open request per resident at a time (a second one gets 409 and shows the open one); at most 3 requests per hour (429) |
| Privacy | The contact phone is visible only to staff roles, never on public screens |

## 6. What the MVP does **not** do (say this honestly if asked)

- **No automatic "closest team".** Teams have no stored location. The control room picks the nearest team by judgement from the incident's map pin.
- **No turn-by-turn routing inside FloodWatch.** The team opens the incident location in OpenStreetMap directions.
- **No live GPS tracking** of teams, and no real dispatch or connection to Rescue 1122 systems.
- **Notifications arrive only while FloodWatch is open** in the browser (polling every 60 s). There is no push to a closed app.
- **Risk is educational:** it compares modeled river flow with the monsoon normal. It is not an official warning.
- The backend keeps login sessions in Java-signed JWTs (`public.users`). If sign-in fails, check `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, and `AUTH_SECRET` in `.env`, and verify the demo accounts exist in `public.users`.

## 7. Timeline and fallbacks

| Minute | Scene |
|---|---|
| 0–1 | Problem and cast (who is who) |
| 1–3 | Scenes 1–2: dashboard and risk |
| 3–5 | Scene 3: subscribe and DEMO alert |
| 5–7 | Scene 4: request help (4a) and the 1122 call (4b) |
| 7–9 | Scenes 5–6: assign the closest team, reserve supplies |
| 9–11 | Scenes 7–8: team route, delivery, resolve, automatic stock return |
| 11–12 | Scene 9 (+10 if time): shelters, Urdu, safety by design |

| If this happens | Do this |
|---|---|
| No internet | The dashboard uses saved forecasts if available and shows SAMPLE for sources that have no usable saved data. Risk shows Unknown when reliable river flow is unavailable. |
| A browser step fails during the demo | Use the matching calls in Appendix A to show the API result. |
| The notification doesn't pop up | Check that the browser supports notifications on this origin, the resident enabled them before the alert was sent, and FloodWatch is still open. Use **Refresh inbox** to show delivery. |
| The second demo alert is refused | That's the 1-per-minute limit working. Wait 60 s or use another area. |
| Login suddenly fails | Check `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, and `AUTH_SECRET` in `.env`, and confirm the backend can reach Supabase PostgreSQL. |

---

## Appendix A – Exact API calls for every scene

Run these from a Bash terminal at the repository root while the backend is running (`http://localhost:8090`).

```bash
API=http://localhost:8090/api
login() { curl -fsS -X POST "$API/auth/login" \
  -H 'Content-Type: application/json' \
  -d "{\"email\":\"$1\",\"password\":\"$2\"}" | python3 -c 'import json,sys; print(json.load(sys.stdin)["token"])'; }
BILAL=$(login resident1@example.com resident1-demo); SANA=$(login admin1@example.com admin1-demo)
USMAN=$(login responder1@example.com responder1-demo); HINA=$(login coordinator1@example.com coordinator1-demo)
J='Content-Type: application/json'

# Scene 1–2: dashboard and risk (public)
curl -s "$API/dashboard?areaId=e-11"
curl -s "$API/risk?areaId=e-11"
curl -s "$API/risk/week?areaId=e-11"

# Scene 3: subscribe, DEMO alert, inbox
curl -s -X POST $API/subscriptions -H "Authorization: Bearer $BILAL" -H "$J" -d '{"areaId":"e-11"}'
curl -s -X POST $API/admin/alerts/demo -H "Authorization: Bearer $SANA" -H "$J" -d '{"areaId":"e-11"}'
curl -s "$API/alerts/mine" -H "Authorization: Bearer $BILAL"

# Scene 4: Bilal requests help and the control room logs Nadia's call
BILAL_CASE=$(curl -s -X POST $API/help-requests -H "Authorization: Bearer $BILAL" -H "$J" \
  -d '{"people":5,"need":"RESCUE","latitude":33.6960,"longitude":72.9730,"note":"Water at the door, two children and an elderly father."}' \
  | python3 -c 'import json,sys; print(json.load(sys.stdin)["id"])')
NADIA_CASE=$(curl -s -X POST $API/incidents -H "Authorization: Bearer $SANA" -H "$J" \
  -d '{"title":"Flooded road outside house, I-10","type":"FLOODED_ROAD","latitude":33.6480,"longitude":73.0370,"description":"Caller Nadia, water knee-deep, road to main bazaar cut off."}' \
  | python3 -c 'import json,sys; print(json.load(sys.stdin)["id"])')

# Scene 5: open list, teams, assign the closest team, the stale-version conflict
curl -s "$API/incidents?status=OPEN" -H "Authorization: Bearer $SANA"
curl -s "$API/teams" -H "Authorization: Bearer $SANA"
curl -s -X PATCH $API/incidents/$BILAL_CASE/status -H "Authorization: Bearer $SANA" -H "$J" -d '{"status":"ASSIGNED","teamId":"team-01","version":1}'
curl -s -X PATCH $API/incidents/$NADIA_CASE/status -H "Authorization: Bearer $SANA" -H "$J" -d '{"status":"ASSIGNED","teamId":"team-03","version":1}'
curl -s -X PATCH $API/incidents/$BILAL_CASE/status -H "Authorization: Bearer $SANA" -H "$J" -d '{"status":"ASSIGNED","teamId":"team-02","version":1}'   # 409

# Scene 6: reserve supplies, and the over-stock refusal
curl -s -X POST $API/allocations -H "Authorization: Bearer $HINA" -H "$J" -d "{\"supplyId\":\"sup-blanket\",\"incidentId\":\"$BILAL_CASE\",\"quantity\":20}"
curl -s -X POST $API/allocations -H "Authorization: Bearer $HINA" -H "$J" -d "{\"supplyId\":\"sup-water\",\"incidentId\":\"$BILAL_CASE\",\"quantity\":200}"
curl -s -X POST $API/allocations -H "Authorization: Bearer $HINA" -H "$J" -d "{\"supplyId\":\"sup-firstaid\",\"incidentId\":\"$BILAL_CASE\",\"quantity\":2}"
curl -s -X POST $API/allocations -H "Authorization: Bearer $HINA" -H "$J" -d "{\"supplyId\":\"sup-tent\",\"incidentId\":\"$BILAL_CASE\",\"quantity\":500}"   # 422

# Scene 7: Usman's view (no volunteer phone numbers for a responder)
curl -s "$API/incidents/$BILAL_CASE" -H "Authorization: Bearer $USMAN"
curl -s "$API/allocations?incidentId=$BILAL_CASE" -H "Authorization: Bearer $USMAN"
curl -s "$API/volunteers" -H "Authorization: Bearer $USMAN"

# Scene 8: deliver blankets and water, resolve, the first-aid kits return to stock
for A in $(curl -s "$API/allocations?incidentId=$BILAL_CASE" -H "Authorization: Bearer $HINA" \
  | python3 -c 'import json,sys; print(" ".join(a["id"] for a in json.load(sys.stdin) if a["supplyId"]!="sup-firstaid"))'); do
  curl -s -X PATCH $API/allocations/$A/deliver -H "Authorization: Bearer $HINA"; done
curl -s -X PATCH $API/incidents/$BILAL_CASE/status -H "Authorization: Bearer $USMAN" -H "$J" -d '{"status":"RESOLVED","version":2}'
curl -s "$API/supplies" -H "Authorization: Bearer $HINA"
curl -s "$API/help-requests/mine" -H "Authorization: Bearer $BILAL"

# Scene 9–10: shelters, support, wrong role
curl -s "$API/shelters?lat=33.6522&lon=73.0131"   # all shelters, nearest to the H-11 demo location first
curl -s "$API/support"
curl -s "$API/incidents" -H "Authorization: Bearer $BILAL"   # 403
```
