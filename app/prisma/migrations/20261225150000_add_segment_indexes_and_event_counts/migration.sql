-- CreateIndex
CREATE INDEX "Segment_eventId_idx" ON "Segment"("eventId");

-- CreateIndex
CREATE INDEX "AthleteSegment_segmentId_idx" ON "AthleteSegment"("segmentId");

-- Backfill Event counts. Pages now read these columns instead of counting
-- athletes on every request, so every event must have them. Ingest keeps them
-- current from here on. Events with no athletes yet stay null.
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
  AND (e."finisherCount" IS DISTINCT FROM c.finishers
    OR e."totalCount" IS DISTINCT FROM c.total);
