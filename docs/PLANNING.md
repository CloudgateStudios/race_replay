# Race Replay — Planning & Ideation

This document consolidates tech debt, feature enhancements, and new feature ideas.
Items that require a database migration are flagged explicitly — those should be
designed and batched before large-scale data ingestion.

---

## 🗺 Order of Operations

### Phase 2 — Quick-win enhancements
> No schema changes needed. Can be built in any order.

| # | Item | Description |
|---|------|-------------|
| 10 | E2 | Segment leaderboard on event page |
| 11 | E3 | Most passes in a single leg leaderboard |

### Phase 3 — New features unlocked by Phase 1
> These depend on schema changes from Phase 1.

| # | Item | Description |
|---|------|-------------|
| 16 | N4 | Race series page (needs S1) |
| 17 | N6 | Race comparison, two events side-by-side |
| 18 | S3 | AthleteProfile model |
| 19 | N2 | Athlete cross-race profile page (needs S3) |
| 20 | N5 | Athlete personal bests (needs S3) |

### Phase 4 — Later / conditional
> Lower urgency or dependent on external factors.

| # | Item | Description |
|---|------|-------------|
| 21 | E8 | Admin ingest UI (useful once catalog is growing fast) |
| 22 | N7 | Embeddable widgets |
| 23 | S4 | Segment position snapshots (only if scraper produces the data) |

---

## Schema — Current State

See [`app/prisma/schema.prisma`](../app/prisma/schema.prisma).

---

## 🔴 Pending Schema Changes

> These should be decided and migrated **before** heavy data ingestion.
> Each is a nullable addition (zero downtime), but the backfill effort
> grows linearly with row count.

### S3 — Stable athlete identity (`AthleteProfile`)

**Problem:** `normalizedName` is a good matching key but it's still duplicated
across every event row. There's no canonical "person" record. This matters for:

- `/athletes/[id]` cross-race profile pages (item #6)
- Deduplication when the same athlete appears with slightly different spellings
- Future features like athlete-claimed profiles or opt-out

**Proposed new model:**

```prisma
model AthleteProfile {
  id             Int       @id @default(autoincrement())
  normalizedName String    @unique
  displayName    String    // canonical spelling, updated to latest ingest
  gender         String?
  country        String?
  appearances    Athlete[]
  createdAt      DateTime  @default(now())
}
```

Add `profileId Int?` → `AthleteProfile` FK on `Athlete`.

**Migration strategy:**

1. Add `AthleteProfile` table and nullable `profileId` on `Athlete` — zero downtime.
2. Run a one-off script that groups existing `Athlete` rows by `normalizedName`,
   creates one `AthleteProfile` per group, and writes `profileId` back to each row.
3. Update ingest to upsert the profile and set `profileId` on each new athlete row.

**Unlocks:** Item #6 (cross-race profile page), clean URL (`/athletes/[id]`),
future athlete search.

**Complexity:** Medium. The grouping script is ~50 lines; ingest change is small.

---

### S4 — Segment position snapshots (for replay/animation)

**Problem:** We currently store passing counts (gained/lost/net) but not the
underlying position-over-time data. If we ever want to animate a race or show
"your position at each checkpoint," we need position snapshots.

**Proposed addition to `AthleteSegment`:**

```prisma
positionAtCheckpoint  Int?   // overall position at this split
```

**Migration:** Nullable — zero downtime. Backfill is feasible if source data
has it; may not be derivable from current CSVs depending on source format.
Check whether the scraper produces it before committing.

**Unlocks:** Race replay animation, "you were Nth at the bike exit" callouts.

---

## 🟡 Feature Enhancements

> Improvements to existing functionality. No schema changes unless noted.

### E2 — Segment leaderboard on event page (existing item #1)

"Best splits" view — fastest swim, fastest bike, fastest run — as a tab on
the event results page.

No schema change.

---

### E3 — "Most passes in a single leg" leaderboard

Companion to E2. A separate table showing the athletes with the highest
`gained` count on each segment — the people who made the most aggressive
moves on course.

No schema change.

---

### E8 — Admin ingest UI (existing item #7)

Password-protected browser-based CSV upload.

No schema change (needs env var `ADMIN_SECRET`).

---

## 🟢 New Features

> Net-new capabilities that don't exist today.

### N2 — Athlete cross-race profile page (existing item #6)

`/athletes/[id]` — all races an athlete has completed in the system, with
overall net passes, finish time, rank per event.

**Schema dependency:** S3 (`AthleteProfile`) required for a clean URL and
deduplication. Can be prototyped using `normalizedName` grouping without S3,
but S3 is the right foundation.

---

### N4 — Race series page

`/series/ironman-703` — all IM 70.3 events in the system, sortable by date
or location, with athlete counts.

**Schema dependency:** S1 (`seriesName`) or S5 (tags).

---

### N5 — Athlete bests / personal records

On the athlete profile or detail page, surface personal bests:

- Fastest finish time at this race distance
- Best overall rank
- Most net passes in a single race

**Schema dependency:** S3 (`AthleteProfile`) makes this trivially queryable
across races. Can be done with `normalizedName` grouping in the meantime.

---

### N6 — Race comparison (two events side-by-side)

Compare two editions of the same race (e.g. 2025 vs 2026 Oceanside) at
the aggregate level — average finish time, fastest swim, field size changes.
Not athlete-level, just event-level stats.

No schema change. Query-only aggregation.

---

### N7 — Embeddable widgets

A small embeddable card (`<iframe>` or Web Component) that a race organizer
or athlete could paste into their own site or blog showing their result.

No schema change. New `/embed/[slug]/[year]/[bib]` route.
