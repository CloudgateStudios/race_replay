import { Prisma, type PrismaClient } from "../src/generated/prisma/client";
import type { AthleteStatus, Gender } from "../src/generated/prisma/client";

export interface AthleteRow {
  bib: string;
  name: string;
  normalizedName: string;
  gender: Gender;
  division: string;
  country: string;
  city: string | null;
  team: string | null;
  status: AthleteStatus;
  finishTime: string | null;
  finishSeconds: number | null;
  waveTime: string | null;
  overallRank: number | null;
  genderRank: number | null;
  divisionRank: number | null;
}

export interface SegmentRow {
  segmentId: number;
  timeSeconds: number | null;
  epochTime: number | null;
  gained: number | null;
  lost: number | null;
  net: number | null;
}

export interface AthleteEntry {
  athlete: AthleteRow;
  segments: SegmentRow[];
}

/**
 * Keeps one entry per bib, the last one in the file. Postgres rejects an upsert
 * that touches the same row twice in one statement.
 */
export function dedupeByBib(entries: AthleteEntry[]): AthleteEntry[] {
  return [...new Map(entries.map((e) => [e.athlete.bib, e])).values()];
}

/** Splits an array into consecutive chunks of at most `size` items. */
export function chunk<T>(items: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, (i + 1) * size)
  );
}

/**
 * Upserts a batch of athletes and all of their legs in one transaction, using
 * one statement for each table. Rows are sent as a single JSON parameter, which
 * avoids Postgres's limit on the number of bind parameters. Bibs must be unique
 * within the batch (see dedupeByBib).
 */
export async function upsertAthletes(
  prisma: PrismaClient,
  eventId: number,
  entries: AthleteEntry[]
): Promise<void> {
  const athletes = JSON.stringify(entries.map((e) => e.athlete));
  const segments = JSON.stringify(
    entries.flatMap((e) => e.segments.map((s) => ({ bib: e.athlete.bib, ...s })))
  );

  await prisma.$transaction([
    prisma.$executeRaw(Prisma.sql`
      INSERT INTO "Athlete" (
        "eventId", "bib", "name", "normalizedName", "gender", "division", "country", "city",
        "team", "status", "finishTime", "finishSeconds", "waveTime", "overallRank",
        "genderRank", "divisionRank"
      )
      SELECT
        ${eventId}::int, "bib", "name", "normalizedName", "gender", "division", "country", "city",
        "team", "status", "finishTime", "finishSeconds", "waveTime", "overallRank",
        "genderRank", "divisionRank"
      FROM jsonb_to_recordset(${athletes}::jsonb) AS r(
        "bib" text, "name" text, "normalizedName" text, "gender" "Gender", "division" text,
        "country" text, "city" text, "team" text, "status" "AthleteStatus", "finishTime" text,
        "finishSeconds" int, "waveTime" text, "overallRank" int, "genderRank" int,
        "divisionRank" int
      )
      ON CONFLICT ("eventId", "bib") DO UPDATE SET
        "name" = EXCLUDED."name",
        "normalizedName" = EXCLUDED."normalizedName",
        "gender" = EXCLUDED."gender",
        "division" = EXCLUDED."division",
        "country" = EXCLUDED."country",
        "city" = EXCLUDED."city",
        "team" = EXCLUDED."team",
        "status" = EXCLUDED."status",
        "finishTime" = EXCLUDED."finishTime",
        "finishSeconds" = EXCLUDED."finishSeconds",
        "waveTime" = EXCLUDED."waveTime",
        "overallRank" = EXCLUDED."overallRank",
        "genderRank" = EXCLUDED."genderRank",
        "divisionRank" = EXCLUDED."divisionRank"
    `),
    prisma.$executeRaw(Prisma.sql`
      INSERT INTO "AthleteSegment" (
        "athleteId", "segmentId", "timeSeconds", "epochTime", "gained", "lost", "net"
      )
      SELECT a."id", r."segmentId", r."timeSeconds", r."epochTime", r."gained", r."lost", r."net"
      FROM jsonb_to_recordset(${segments}::jsonb) AS r(
        "bib" text, "segmentId" int, "timeSeconds" float8, "epochTime" float8, "gained" int,
        "lost" int, "net" int
      )
      JOIN "Athlete" a ON a."eventId" = ${eventId}::int AND a."bib" = r."bib"
      ON CONFLICT ("athleteId", "segmentId") DO UPDATE SET
        "timeSeconds" = EXCLUDED."timeSeconds",
        "epochTime" = EXCLUDED."epochTime",
        "gained" = EXCLUDED."gained",
        "lost" = EXCLUDED."lost",
        "net" = EXCLUDED."net"
    `),
  ]);
}
