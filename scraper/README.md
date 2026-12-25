# Race Replay — Scraper

Standalone scripts to fetch race data from timing providers, inspect timing
point structure, and run the leg-by-leg physical passing algorithm.

Run these locally before ingesting data into the database. The scraper only
uses built-in Node.js modules (Node 18+ for global `fetch`; CI and the app use
Node 24), so there is nothing to install.

---

## Structure

```
scraper/
  racereplay.mjs        ← entry point; dispatches to a provider via --provider
  check-legs.mjs        ← preview RTRT timing points before scraping
  test-algorithm.mjs    ← unit tests for the passing algorithm
  test-rtrt.mjs         ← unit tests for the RTRT provider + lib/format.mjs
  test-raceresult.mjs   ← unit tests for the raceresult provider
  test-myraceresult.mjs ← unit tests for the myraceresult provider
  test-raceresults360.mjs ← unit tests for the raceresults360 provider
  lib/
    algorithm.mjs       ← FenwickTree, passing algorithm, normalizeAthletes
    cache.mjs           ← split file read/write helpers (RTRT only)
    display.mjs         ← ProgressDisplay
    format.mjs          ← parseTime, fmtTimeLong, fmtElapsed, cleanLabel
    output.mjs          ← printReport, buildOutputCSV
  providers/
    rtrt.mjs            ← RTRT.me (existing races)
    raceresult.mjs      ← raceresult.com / myrace.ai
    myraceresult.mjs    ← my.raceresult.com (direct raceresult-hosted events)
    raceresults360.mjs  ← RaceResults 360 (Trinity Timing results widget)
  data/                 ← output CSVs and cached split JSON files
```

---

## Typical workflow

### RTRT races (track.rtrt.me)

#### Step 1 — Find the event ID and app ID

1. Go to **https://track.rtrt.me** and find the race
2. The URL will be `https://track.rtrt.me/e/<EVENT-ID>` — the last segment is the event ID
3. View page source (`Cmd+U`) and search for `"appid"` to find the app ID

#### Step 2 — Check the legs before scraping

Always run `check-legs.mjs` first to confirm the timing point structure matches
what you expect. This is especially important for older events that may have
extra intermediate checkpoints that need to be collapsed.

```bash
node scraper/check-legs.mjs <event-id> --appid <id>
```

Output shows every timing point — its raw name, label, cleaned leg name, and km
position — and which will be used vs. excluded. The **Final leg names** line at
the bottom is what gets stored in the database.

**Canonical legs for IRONMAN triathlons:** `Swim, T1, Bike, T2, Run`

If you see extra intermediate run splits (e.g. `Run 1.7mi, Run 14.8mi`) that
means the event has additional published checkpoints. Use the `--points` flag
in the next step to force only the canonical checkpoints.

#### Step 3 — Run the scraper

```bash
node scraper/racereplay.mjs <event-id> --appid <id> [options]
```

Examples:

```bash
# Standard run
node scraper/racereplay.mjs IRM-ARIZONA-2025 --appid <id>

# Force canonical checkpoints (use when check-legs shows extra splits)
node scraper/racereplay.mjs IRM-ARIZONA-2025 --appid <id> --points START,SWIM,T1,BIKE,T2,FINISH

# Re-fetch everything, ignoring cached split files
node scraper/racereplay.mjs IRM-ARIZONA-2025 --appid <id> --fresh
```

**RTRT flags:**

```
--appid <id>          RTRT tracker app ID. Required.
--points A,B,C        Force specific timing points — use to collapse extra splits
--concurrency <n>     Parallel point fetches (default: 4)
--fresh               Ignore cached split files and re-fetch everything
```

Split data is cached to `scraper/data/` as `<EVENT-ID>_splits_<POINT>.json`,
making a run resumable if interrupted.

**Timing:** ~300ms/page + 5s between timing points. A 24K-athlete event with
3 timing points takes ~18 minutes.

---

### raceresult races (myrace.ai)

No event ID or app ID needed — just the myrace.ai results page URL and the
race date. All splits arrive in a single API call; no caching is used.

```bash
node scraper/racereplay.mjs <slug> --provider raceresult \
  --url https://myrace.ai/races/<slug>/results \
  --race-date <YYYY-MM-DD>
```

Examples:

```bash
# Auto-discover the API URL from the myrace.ai page
node scraper/racereplay.mjs cim-2025 --provider raceresult \
  --url https://myrace.ai/races/cim-2025/results \
  --race-date 2025-12-07

# Skip discovery and use a direct raceresult.com API URL
node scraper/racereplay.mjs cim-2025 --provider raceresult \
  --api-url https://api.raceresult.com/374113/IMU05T607SLSY3BXCUM067VWT8HGBEHA \
  --race-date 2025-12-07
```

**raceresult flags:**

```
--url <url>           myrace.ai results page — API endpoint is discovered automatically
--api-url <url>       Direct raceresult.com API URL (skips page discovery)
--race-date <date>    Race date as YYYY-MM-DD. Required. Converts time-of-day
                      split values to Unix epoch timestamps.
```

---

### myraceresult races (my.raceresult.com)

For races hosted directly on my.raceresult.com (not via myrace.ai). The event
ID is in the URL — `https://my.raceresult.com/353495/` → ID is `353495`. Auth
key and contest list are discovered automatically from the event config.

Multi-contest events (Sprint, Duathlon, Aquabike, etc.) each need a separate
scraper run with `--contest`.

```bash
node scraper/racereplay.mjs <slug> --provider myraceresult \
  --url https://my.raceresult.com/<id>/ \
  --race-date <YYYY-MM-DD> \
  --contest <name>
```

Examples:

```bash
# Sprint contest — defaults to the first contest if --contest is omitted
node scraper/racereplay.mjs naperville-sprint-2025 --provider myraceresult \
  --url https://my.raceresult.com/353495/ \
  --race-date 2025-08-03 \
  --contest Sprint

# Duathlon contest from the same event
node scraper/racereplay.mjs naperville-duathlon-2025 --provider myraceresult \
  --url https://my.raceresult.com/353495/ \
  --race-date 2025-08-03 \
  --contest Duathlon
```

**myraceresult flags:**

```
--url <url>           my.raceresult.com event URL. Required.
--race-date <date>    Race date as YYYY-MM-DD. Required. Converts time-of-day
                      split values to Unix epoch timestamps.
--contest <name>      Contest ShowAs name (e.g. "Sprint", "Duathlon").
                      Defaults to the first contest listed in the event config.
--concurrency <n>     Parallel athlete detail fetches (default: 20).
                      Each athlete requires one API call for TOD timestamps.
```

Unlike the `raceresult` provider which uses a single bulk API call, this provider
fetches one detail view per athlete for TOD timestamps. At 20–30 concurrency,
1,200 athletes resolve in ~3 seconds.

---

### raceresults360 races (Trinity Timing)

For races on Trinity Timing's results page
(`https://trinitytiming.com/results/#/race/<raceKey>/<event>/`), which embeds
the RaceResults 360 widget. One paginated API call per 30 athletes; each
record includes the athlete's start time and time-of-day at every leg.

The API only answers requests carrying the timing company's account key and
whitelisted Origin; the provider sends both (default account `trinitytiming`).
Raw records include contact details such as email — the provider reads only
the fields it needs and never writes those to disk.

Each division group (Individuals, Relays, Aquabike, …) is a separate numbered
event. Use `--events` to merge several into one output, e.g. `1,2` to match
how my.raceresult.com groups Sprint individuals and relays together.

```bash
node scraper/racereplay.mjs naperville-sprint-2024 --provider raceresults360 \
  --url "https://trinitytiming.com/results/#/race/xqLA2e/1/" \
  --race-date 2024-08-04 \
  --events 1,2
```

**raceresults360 flags:**

```
--url <url>           Results URL containing #/race/<raceKey>/. Required.
--race-date <date>    Race date as YYYY-MM-DD. Required.
--events <list>       Event numbers to merge (default: the event in the URL).
--account <id>        RR360 account id (default: trinitytiming).
--origin <url>        Whitelisted origin (default: https://<account>.com).
```

---

### Shared flags (all providers)

```
--output-dir <dir>    Write output here (default: scraper/data/)
--verify              After the O(n log n) algorithm, also run the O(n²)
                      reference and diff the results
```

**Output:** `scraper/data/<slug>_passing.csv`

---

### Step 4 — Ingest into the database

```bash
cd app
npx tsx scripts/ingest.ts ../scraper/data/<slug>_passing.csv \
  --slug <slug> \
  --race-name "<Race Name>" \
  --year <YYYY> \
  --event-type <triathlon|road_race> \
  --event-date <YYYY-MM-DD>
```

Race metadata (location, country, distanceType, seriesName, website) and
segment name normalization (`FINISH → Run`) are loaded automatically from
`app/scripts/races.config.json` when the slug is recognized.

Add `--dry-run` to validate columns and preview segment names without writing:

```bash
npx tsx scripts/ingest.ts ../scraper/data/<slug>_passing.csv \
  --dry-run --slug <slug>
```

---

## Segment name normalization

The scraper outputs timing point names as column headers (e.g. `FINISH Time`).
The ingest script renames these to canonical names before storing them.

Current mapping for IRONMAN events (defined in `app/scripts/races.config.json`):

| CSV column | Stored as |
|------------|-----------|
| SWIM       | Swim      |
| T1         | T1        |
| BIKE       | Bike      |
| T2         | T2        |
| FINISH     | Run       |

This ensures all years of the same race use consistent segment names even when
a provider adds or removes intermediate checkpoints year to year.

---

## Known events

### RTRT provider

| Race                     | Year | Event ID                   | Notes                                          |
| ------------------------ | ---- | -------------------------- | ---------------------------------------------- |
| IM Wisconsin             | 2022 | IRM-WISCONSIN-2022         | Use `--points START,SWIM,T1,BIKE,T2,FINISH`    |
| IM Wisconsin             | 2023 | IRM-WISCONSIN-2023         |                                                |
| IM Wisconsin             | 2024 | IRM-WISCONSIN-2024         |                                                |
| IM 70.3 Chattanooga      | 2026 | IRM-CHATTANOOGA703-2026    |                                                |
| IM 70.3 Oceanside        | 2025 | IRM-OCEANSIDE703-2025      |                                                |
| IM 70.3 Oceanside        | 2026 | IRM-OCEANSIDE703-2026      |                                                |
| BofA Shamrock Shuffle    | 2026 | BASS2026                   | Uses a different app ID                        |

### raceresult provider

| Race                     | Year | myrace.ai slug | Race date  |
| ------------------------ | ---- | -------------- | ---------- |
| California International | 2024 | cim-2024       | 2024-12-08 |
| California International | 2025 | cim-2025       | 2025-12-07 |

### myraceresult provider

| Race                       | Year | Event ID | Contests                              | Race date  |
| -------------------------- | ---- | -------- | ------------------------------------- | ---------- |
| Naperville Sprint Triathlon | 2025 | 353495   | Sprint, Duathlon, Aquabike, Kids      | 2025-08-03 |

### raceresults360 provider

| Race                        | Year | Race key | Events                                                    | Race date  |
| --------------------------- | ---- | -------- | --------------------------------------------------------- | ---------- |
| Naperville Sprint Triathlon | 2024 | xqLA2e   | 1 Individuals, 2 Relays, 3 Aquabike, 4 Duathlon, 5 Kids   | 2024-08-04 |

---

## Unit tests

```bash
node scraper/test-algorithm.mjs
```

Checks the passing algorithm against hand-crafted datasets with known
results, covering gun-start, mass-start wave, and mixed wave scenarios plus DNF
handling. Run it before trusting output from a new race.

```bash
node scraper/test-rtrt.mjs
node scraper/test-raceresult.mjs
node scraper/test-myraceresult.mjs
node scraper/test-raceresults360.mjs
```

Provider tests cover each provider's pure transform logic with no network
calls. `test-myraceresult.mjs` also covers events whose detail views have extra
timing mats (e.g. "InTran", "Announcer") that are not leg boundaries.

CI runs all of these on every pull request. To run them all at once:

```bash
for t in scraper/test-*.mjs; do node "$t" || exit 1; done
```

These tests are not run in CI, so run them locally whenever you change the
scraper.

---

## How physical passing works

In a time-trial (TT) start race, athletes enter one at a time. A "physical
pass" requires knowing who was actually ahead on course — which requires each
athlete's individual start time.

Race Replay uses per-athlete start epoch times to compute the absolute clock
time each athlete was at every checkpoint. Comparing two athletes' absolute
checkpoint times directly answers "who was physically ahead?"

**Key identity:**

```
epochTime[any_point] = startEpoch + chipSplitSeconds
```

**Swim leg:** Uses `startEpoch` as the "before" position and
`startEpoch + swimSecs` as the "after" — the same before→after comparison
used by every other leg.

For `raceresult` races, time-of-day split values (either `HH:MM:SS` strings or
float seconds-since-midnight) are converted to Unix epoch using `--race-date`.

For `myraceresult` races, TOD values come from per-athlete detail views
(`HH:MM:SS` format) and are converted to epoch the same way.

For `raceresults360` races, each record already includes the athlete's start
time and time of day at every leg; these are converted to epoch with
`--race-date`.

---

## Verified results

### 2024 Naperville Sprint Triathlon — Individuals + Relays (naperville-sprint-2024)

1,290 athletes · 1,280 finishers · 10 DNFs · 5 legs (Swim, Transition1, Bike, Transition2, Run) · all invariants pass ✅

raceresults360 provider · physical start mode (1,290/1,290 start epochs matched) · `--verify` identical

### 2025 Naperville Sprint Triathlon — Sprint (naperville-sprint-2025)

1,233 athletes · 5 legs (Swim, Transition1, Bike, Transition2, Run) · all invariants pass ✅

myraceresult provider · physical wave-start mode (1,232/1,233 start epochs matched)

### 2025 California International Marathon (cim-2025)

8,815 athletes · 10 legs · all invariants pass ✅

### 2024 California International Marathon (cim-2024)

8,369 athletes · 10 legs · all invariants pass ✅

### 2026 Bank of America Shamrock Shuffle (BASS2026)

24,216 athletes · 24,152 finishers · 64 DNFs · 2 legs (5K, Finish)

- 5K: gained = lost = 8,805,358 ✅
- Finish: gained = lost = 7,864,006 ✅

### 2026 IM 70.3 Oceanside (IRM-OCEANSIDE703-2026)

3,171 athletes · 2,973 finishers · 198 DNFs · 3,170 RTRT start times matched

All 5 leg invariants pass.

### 2025 IM 70.3 Oceanside

2,962 athletes · 2,540 finishers · 196 DNFs · 2,564 RTRT start times matched

All 5 leg invariants pass.

### 2025 IM 70.3 Rockford

2,071 athletes · 1,821 finishers · 249 DNFs · 2,004 RTRT start times matched

All 5 leg invariants pass. Cross-checked Tom Arra (bib 361, overall 751st):

| Leg             | Reference | Algorithm | Delta    |
| --------------- | --------- | --------- | -------- |
| Swim passed     | 70        | 76        | +6       |
| Swim got passed | 12        | 11        | -1       |
| Bike passed     | 140       | 137       | -3       |
| Bike got passed | 65        | 66        | +1       |
| Run passed      | 19        | 19        | ✅ exact |
| Run got passed  | 196       | 184       | -12      |

Remaining delta explained by ~67 athletes present in one dataset but not the
other (97% match rate).
