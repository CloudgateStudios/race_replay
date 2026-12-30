import { cache } from "react";
import { cacheQuery } from "@/lib/data-cache";
import { clearMissingPasses } from "@/lib/formatting";
import { prisma } from "@/lib/prisma";

const queryEvent = cacheQuery(
  "event",
  (slug: string, year: number) =>
    prisma.event.findFirst({
      where: { year, race: { slug } },
      include: {
        race: { select: { id: true, name: true, slug: true } },
        segments: { orderBy: { displayOrder: "asc" } },
      },
    }),
  // Ingest writes totalCount last. Until then the event is missing or half
  // loaded, and should show up as soon as it's ready.
  (event) => event?.totalCount != null
);

/**
 * Looks up one year of a race with its legs in display order. Returns null when
 * the race or year doesn't exist. Wrapped in React's cache() so a page and its
 * generateMetadata share a single lookup per request.
 */
export const getEvent = cache(async (slug: string, year: number) => {
  if (Number.isNaN(year)) return null;
  const event = await queryEvent(slug, year);
  return event && { ...event, date: new Date(event.date) };
});

export type EventWithSegments = NonNullable<Awaited<ReturnType<typeof getEvent>>>;

/** Looks up an athlete by bib, with leg results in display order and their profile. */
export const getAthlete = cache(async (eventId: number, bib: string) => {
  const athlete = await prisma.athlete.findUnique({
    where: { eventId_bib: { eventId, bib } },
    include: {
      segments: {
        include: { segment: true },
        orderBy: { segment: { displayOrder: "asc" } },
      },
      profile: { select: { id: true, _count: { select: { appearances: true } } } },
    },
  });
  return athlete && { ...athlete, segments: clearMissingPasses(athlete.segments) };
});

export type AthleteWithSegments = NonNullable<Awaited<ReturnType<typeof getAthlete>>>;

async function queryEventSummary(eventId: number, segmentIds: number[]) {
  const [statusCounts, segmentCounts, genders, divisions] = await Promise.all([
    prisma.athlete.groupBy({ by: ["status"], where: { eventId }, _count: { id: true } }),
    prisma.athleteSegment.groupBy({
      by: ["segmentId"],
      where: { segmentId: { in: segmentIds }, timeSeconds: { not: null } },
      _count: { id: true },
    }),
    prisma.athlete.groupBy({ by: ["gender"], where: { eventId }, orderBy: { gender: "asc" } }),
    prisma.athlete.groupBy({
      by: ["division"],
      where: { eventId, division: { not: "" } },
      orderBy: { division: "asc" },
    }),
  ]);
  return {
    totalAthletes: statusCounts.reduce((sum, g) => sum + g._count.id, 0),
    startedCount: statusCounts
      .filter((g) => g.status !== "DNS")
      .reduce((sum, g) => sum + g._count.id, 0),
    finisherCount: statusCounts.find((g) => g.status === "FIN")?._count.id ?? 0,
    segmentCounts: segmentCounts.map((g) => ({ segmentId: g.segmentId, count: g._count.id })),
    genders: genders.map((g) => g.gender),
    divisions: divisions.map((d) => d.division),
  };
}

const cachedEventSummary = cacheQuery("event-summary", queryEventSummary);

/**
 * Event-wide totals and filter options. These don't depend on the search,
 * filters, sort or page, so they are cached rather than recomputed each time
 * one of those changes.
 */
export function getEventSummary(event: EventWithSegments) {
  const segmentIds = event.segments.map((s) => s.id);
  // Ingest writes totalCount last. Until then the athlete rows are still
  // changing, so don't cache a half-loaded event.
  if (event.totalCount == null) return queryEventSummary(event.id, segmentIds);
  return cachedEventSummary(event.id, segmentIds);
}
