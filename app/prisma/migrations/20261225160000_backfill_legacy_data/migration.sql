-- Data-only migration. Replaces the one-off audit/backfill/cleanup scripts that
-- used to live in app/scripts, so every environment is brought up to date on
-- deploy. Each statement only touches rows that are still wrong, so this does
-- nothing on a database where those scripts have already run.

-- Country: 3-letter codes to ISO 3166-1 alpha-2 (same map as scripts/ingest.ts).
UPDATE "Athlete" a
SET "country" = m.alpha2
FROM (VALUES
  ('RUS', 'RU'), ('USA', 'US'), ('GBR', 'GB'), ('CAN', 'CA'),
  ('AUS', 'AU'), ('DEU', 'DE'), ('FRA', 'FR'), ('ITA', 'IT'),
  ('ESP', 'ES'), ('BRA', 'BR'), ('JPN', 'JP'), ('CHN', 'CN')
) AS m(alpha3, alpha2)
WHERE a."country" = m.alpha3;

-- Times: older ingests stored the scraper's "--:--:--" placeholder for DNF/DNS.
UPDATE "Athlete" SET "finishTime" = NULL WHERE "finishTime" = '--:--:--';
UPDATE "Athlete" SET "waveTime" = NULL WHERE "waveTime" = '--:--:--';

-- Division: older raceresult ingests stored "1. M20-24" (place + division).
UPDATE "Athlete"
SET "division" = TRIM(REGEXP_REPLACE("division", '^[0-9]+\.\s*', ''))
WHERE "division" ~ '^[0-9]+\.';

-- The matching category totals were counted per place, so they are meaningless.
DELETE FROM "CategoryResult"
WHERE "category" = 'division' AND "name" ~ '^[0-9]+\.';

-- Normalized name: same result as normalizeName() in scripts/ingest.ts. NFD
-- splits accents from their letters, then everything but a-z, 0-9 and spaces
-- is dropped.
UPDATE "Athlete"
SET "normalizedName" = TRIM(REGEXP_REPLACE(
  REGEXP_REPLACE(LOWER(NORMALIZE("name", NFD)), '[^a-z0-9\s]', '', 'g'),
  '\s+', ' ', 'g'))
WHERE "normalizedName" IS NULL;

-- Finish seconds: the sum of every leg including the last, or null when any leg
-- time is missing. An earlier backfill left out the final leg.
UPDATE "Athlete" a
SET "finishSeconds" = s.seconds
FROM (
  SELECT ath."id",
         CASE WHEN COUNT(*) = COUNT(seg."timeSeconds")
              THEN FLOOR(SUM(seg."timeSeconds") + 0.5)::int
         END AS seconds
  FROM "Athlete" ath
  LEFT JOIN "AthleteSegment" seg ON seg."athleteId" = ath."id"
  GROUP BY ath."id"
) s
WHERE s."id" = a."id" AND a."finishSeconds" IS DISTINCT FROM s.seconds;

-- Event counts, for events ingested before the columns existed. Events with no
-- athletes stay null, which means "not loaded yet".
UPDATE "Event" e
SET "finisherCount" = c.finishers,
    "totalCount" = c.total
FROM (
  SELECT "eventId",
         COUNT(*) FILTER (WHERE "status" = 'FIN')::int AS finishers,
         COUNT(*)::int AS total
  FROM "Athlete"
  GROUP BY "eventId"
) c
WHERE c."eventId" = e."id"
  AND (e."finisherCount" IS NULL OR e."totalCount" IS NULL);
