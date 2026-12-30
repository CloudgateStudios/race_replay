import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { cacheQuery } from "@/lib/data-cache";
import { prisma } from "@/lib/prisma";
import { Gender } from "@/generated/prisma/client";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EventFilters } from "./filters";
import { EventFunnel } from "./funnel";
import { SortHeader } from "./sort-header";
import { getEvent, getEventSummary } from "@/lib/events";
import { clearMissingPasses, netColor, netLabel, overallNet } from "@/lib/formatting";
import { BASE_URL } from "@/lib/site";
import { first, positiveInt } from "@/lib/search-params";

const PAGE_SIZE = 50;

interface Props {
  params: Promise<{ slug: string; year: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

// nullable columns sort with nulls last in both directions so DNFs/DNSs
// (null rank/finish) never lead the table.
const SORTABLE_COLUMNS: Record<string, { key: string; nullable: boolean }> = {
  rank: { key: "overallRank", nullable: true },
  name: { key: "name", nullable: false },
  bib: { key: "bib", nullable: false },
  // finishTime is a display string ("9:59:59"), which sorts lexicographically —
  // sort on the numeric finishSeconds column instead.
  finish: { key: "finishSeconds", nullable: true },
};

interface ResultsQuery {
  eventId: number;
  q: string;
  gender: Gender | null;
  division: string;
  sort: string;
  dir: "asc" | "desc";
  page: number;
}

/** One page of the results table, and how many athletes match in total. */
async function queryResults({ eventId, q, gender, division, sort, dir, page }: ResultsQuery) {
  const where = {
    eventId,
    ...(q && {
      OR: [
        { name: { contains: q, mode: "insensitive" as const } },
        { bib: { contains: q, mode: "insensitive" as const } },
      ],
    }),
    ...(gender !== null && { gender }),
    ...(division && { division }),
  };

  const sortCol = SORTABLE_COLUMNS[sort];
  // Ties, including everyone without a rank, fall back to finish time and then
  // id. Without a unique last key, athletes could repeat or go missing between
  // pages.
  const orderBy = [
    { [sortCol.key]: sortCol.nullable ? { sort: dir, nulls: "last" as const } : dir },
    ...(sortCol.key === "finishSeconds"
      ? []
      : [{ finishSeconds: { sort: "asc" as const, nulls: "last" as const } }]),
    { id: "asc" as const },
  ];

  const [total, athletes] = await Promise.all([
    prisma.athlete.count({ where }),
    prisma.athlete.findMany({
      where,
      orderBy,
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        bib: true,
        name: true,
        division: true,
        status: true,
        finishTime: true,
        overallRank: true,
        segments: {
          orderBy: { segment: { displayOrder: "asc" } },
          select: { segmentId: true, timeSeconds: true, gained: true, lost: true, net: true },
        },
      },
    }),
  ]);
  return { total, athletes };
}

const cachedResults = cacheQuery("event-results", queryResults);

export async function generateMetadata({ params }: Props) {
  const { slug, year } = await params;
  const event = await getEvent(slug, parseInt(year, 10));
  if (!event) return { title: "Not Found" };
  const { totalAthletes, finisherCount } = await getEventSummary(event);
  const finishPct = totalAthletes > 0 ? ((finisherCount / totalAthletes) * 100).toFixed(1) : "0";
  const title = `${event.race.name} ${year}`;
  const description = `${event.race.name} ${year} results — ${totalAthletes.toLocaleString()} athletes, ${finisherCount.toLocaleString()} finishers (${finishPct}%). See leg-by-leg passing data on Race Replay.`;
  return {
    title,
    description,
    openGraph: { siteName: "Race Replay", title, description },
  };
}

export default async function EventPage({ params, searchParams }: Props) {
  const { slug, year: yearStr } = await params;
  const sp = await searchParams;

  const year = parseInt(yearStr, 10);
  if (isNaN(year)) notFound();

  const q = first(sp.q)?.trim() ?? "";
  const genderParam = first(sp.gender) ?? "";
  const gender = (Object.values(Gender) as string[]).includes(genderParam)
    ? (genderParam as Gender)
    : null;
  const division = first(sp.division) ?? "";
  const sortParam = first(sp.sort) ?? "";
  const sort = Object.hasOwn(SORTABLE_COLUMNS, sortParam) ? sortParam : "rank";
  const dir: "asc" | "desc" = first(sp.dir) === "desc" ? "desc" : "asc";
  const page = positiveInt(sp.page, 1);

  const event = await getEvent(slug, year);
  if (!event) notFound();

  const race = event.race;

  const filters: ResultsQuery = { eventId: event.id, q, gender, division, sort, dir, page };
  // Searches rarely repeat, so caching them would only fill the cache.
  const getResults = q || event.totalCount == null ? queryResults : cachedResults;
  const [summary, { total, athletes }] = await Promise.all([
    getEventSummary(event),
    getResults(filters),
  ]);
  const { totalAthletes, startedCount, finisherCount, genders, divisions } = summary;
  const segmentCounts = event.segments.map((seg) => ({
    segmentId: seg.id,
    name: seg.name,
    isFinish: seg.isFinish,
    count: summary.segmentCounts.find((c) => c.segmentId === seg.id)?.count ?? 0,
  }));

  const hasDivisions = divisions.some((d) => d.trim() !== "");
  const totalPages = Math.ceil(total / PAGE_SIZE);
  const hasFilters = q !== "" || gender !== null || division !== "";

  function pageUrl(p: number) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(sp)) {
      const v = first(value);
      if (v != null) params.set(key, v);
    }
    params.set("page", String(p));
    return `?${params.toString()}`;
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SportsEvent",
    name: `${race.name} ${year}`,
    startDate: event.date.toISOString().slice(0, 10),
    url: `${BASE_URL}/events/${slug}/${year}`,
    organizer: { "@type": "Organization", name: race.name },
    competitor: { "@type": "Person", name: `${totalAthletes.toLocaleString()} athletes` },
  };

  return (
    <div>
      <script
        type="application/ld+json"
        // JSON.stringify does not escape "<", so a value containing "</script>"
        // would break out of this block — escape it for any data source.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <Breadcrumbs items={[{ label: race.name, href: `/events/${slug}` }]} />

      <h1 className="mb-1 text-3xl font-bold tracking-tight">
        {race.name} <span className="text-muted-foreground font-normal">{year}</span>
      </h1>

      {/* Event type badge */}
      <div className="mb-4">
        <Badge variant="secondary">{event.type === "TRIATHLON" ? "Triathlon" : "Road Race"}</Badge>
      </div>

      {/* Athlete funnel */}
      <EventFunnel
        startedCount={startedCount}
        finisherCount={finisherCount}
        segmentCounts={segmentCounts}
      />

      <Suspense>
        <EventFilters genders={genders} divisions={divisions} />
      </Suspense>

      {/* Results count + "Find me" CTA when exactly one match */}
      <div className="mb-3 flex items-center justify-between gap-4">
        <p className="text-muted-foreground text-sm">
          {total.toLocaleString()} result{total !== 1 ? "s" : ""}
          {page > 1 ? ` — page ${page} of ${totalPages}` : ""}
        </p>
        {q && total === 1 && athletes[0] && (
          <Link
            href={`/events/${slug}/${year}/${athletes[0].bib}`}
            className="bg-primary/10 text-primary-text hover:bg-primary/20 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium transition-colors"
          >
            View {athletes[0].name} →
          </Link>
        )}
      </div>

      {athletes.length === 0 ? (
        <div className="rounded-md border px-4 py-12 text-center text-sm">
          <p className="font-medium">No athletes found</p>
          <p className="text-muted-foreground mt-1">
            {hasFilters ? (
              <>
                Try a different name or bib, or{" "}
                {/* A full page load, so the search box is cleared too. */}
                <a
                  href={`/events/${slug}/${year}`}
                  className="text-primary-text font-medium underline underline-offset-4"
                >
                  clear the search and filters
                </a>
                .
              </>
            ) : (
              "There are no athletes on this page."
            )}
          </p>
        </div>
      ) : (
        /* Table: on mobile shows Rank, Name (+ status badge inline), Overall Net only.
          Secondary columns (Bib, Division, Status, Finish, per-segment nets) are
          hidden on small screens and revealed at sm breakpoint, except the
          finish time, which moves under the name. */
        <div className="overflow-x-auto rounded-md border">
          <Table className="table-fixed sm:table-auto">
            <TableHeader>
              <TableRow>
                <TableHead className="w-14 sm:w-auto">
                  <SortHeader column="rank" label="Rank" currentSort={sort} currentDir={dir} />
                </TableHead>
                <TableHead className="hidden sm:table-cell">
                  <SortHeader column="bib" label="Bib" currentSort={sort} currentDir={dir} />
                </TableHead>
                <TableHead className="w-auto">
                  <SortHeader column="name" label="Name" currentSort={sort} currentDir={dir} />
                </TableHead>
                {hasDivisions && <TableHead className="hidden sm:table-cell">Division</TableHead>}
                <TableHead className="hidden sm:table-cell">Status</TableHead>
                <TableHead className="hidden sm:table-cell">
                  <SortHeader column="finish" label="Finish" currentSort={sort} currentDir={dir} />
                </TableHead>
                {event.segments.map((seg) => (
                  <TableHead key={`${seg.id}-net`} className="hidden text-center sm:table-cell">
                    {seg.name} Net
                  </TableHead>
                ))}
                <TableHead className="w-24 text-center sm:w-auto">Overall Net</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {athletes.map((athlete) => {
                const legs = clearMissingPasses(athlete.segments);
                const net = overallNet(athlete.status, legs);
                return (
                  <TableRow key={athlete.id} className="hover:bg-muted/50">
                    <TableCell className="tabular-nums">{athlete.overallRank ?? "—"}</TableCell>
                    <TableCell className="hidden font-mono text-sm tabular-nums sm:table-cell">
                      {athlete.bib}
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/events/${slug}/${year}/${athlete.bib}`}
                        className="font-medium hover:underline"
                      >
                        {athlete.name}
                      </Link>
                      {/* Status badge shown inline on mobile only */}
                      {athlete.status !== "FIN" && (
                        <Badge variant="outline" className="ml-2 text-xs sm:hidden">
                          {athlete.status}
                        </Badge>
                      )}
                      {athlete.finishTime && (
                        <div className="text-muted-foreground font-mono text-xs tabular-nums sm:hidden">
                          {athlete.finishTime}
                        </div>
                      )}
                    </TableCell>
                    {hasDivisions && (
                      <TableCell className="text-muted-foreground hidden text-sm sm:table-cell">
                        {athlete.division || "—"}
                      </TableCell>
                    )}
                    <TableCell className="hidden sm:table-cell">
                      <Badge variant={athlete.status === "FIN" ? "secondary" : "outline"}>
                        {athlete.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden font-mono text-sm tabular-nums sm:table-cell">
                      {athlete.finishTime ?? "—"}
                    </TableCell>
                    {event.segments.map((seg) => {
                      const net = legs.find((s) => s.segmentId === seg.id)?.net ?? null;
                      return (
                        <TableCell
                          key={`${athlete.id}-${seg.id}-net`}
                          className={`hidden text-center font-medium tabular-nums sm:table-cell ${netColor(net)}`}
                        >
                          {netLabel(net)}
                        </TableCell>
                      );
                    })}
                    <TableCell className={`text-center font-bold tabular-nums ${netColor(net)}`}>
                      {netLabel(net)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-4 flex items-center gap-2">
          {page > 1 && (
            <Link
              href={pageUrl(page - 1)}
              className="hover:bg-muted rounded border px-3 py-1 text-sm"
            >
              ← Prev
            </Link>
          )}
          <span className="text-muted-foreground text-sm">
            Page {page} of {totalPages}
          </span>
          {page < totalPages && (
            <Link
              href={pageUrl(page + 1)}
              className="hover:bg-muted rounded border px-3 py-1 text-sm"
            >
              Next →
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
