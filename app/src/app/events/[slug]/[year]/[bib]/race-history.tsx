import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { isMatchableName, pickSameAthlete } from "@/lib/athlete-match";
import type { AthleteWithSegments } from "@/lib/events";
import { formatSeconds, netColor, netLabel, overallNet, rankLabel } from "@/lib/formatting";
import { prisma } from "@/lib/prisma";

/** Finds the same athlete in other years of a race. */
export async function getRaceHistory(athlete: AthleteWithSegments, raceId: number, year: number) {
  if (!isMatchableName(athlete.normalizedName)) return [];
  const namesakes = await prisma.athlete.findMany({
    where: {
      normalizedName: athlete.normalizedName,
      id: { not: athlete.id },
      event: { raceId },
    },
    select: {
      bib: true,
      gender: true,
      division: true,
      country: true,
      status: true,
      finishTime: true,
      finishSeconds: true,
      overallRank: true,
      genderRank: true,
      divisionRank: true,
      event: { select: { year: true } },
      segments: { select: { net: true } },
    },
    orderBy: { event: { year: "asc" } },
  });
  return pickSameAthlete({ ...athlete, event: { year } }, namesakes);
}

interface Props {
  slug: string;
  raceName: string;
  year: number;
  athlete: AthleteWithSegments;
  history: Awaited<ReturnType<typeof getRaceHistory>>;
}

/** Year-by-year results, with each other year compared to this one. */
export function RaceHistory({ slug, raceName, year, athlete, history }: Props) {
  const rows = [
    {
      eventYear: year,
      finishTime: athlete.finishTime,
      finishSeconds: athlete.finishSeconds,
      overallRank: athlete.overallRank,
      genderRank: athlete.genderRank,
      divisionRank: athlete.divisionRank,
      net: overallNet(athlete.status, athlete.segments),
      status: athlete.status,
      bib: athlete.bib,
      isCurrent: true,
    },
    ...history.map((h) => ({
      eventYear: h.event.year,
      finishTime: h.finishTime,
      finishSeconds: h.finishSeconds,
      overallRank: h.overallRank,
      genderRank: h.genderRank,
      divisionRank: h.divisionRank,
      net: overallNet(h.status, h.segments),
      status: h.status,
      bib: h.bib,
      isCurrent: false,
    })),
  ].sort((a, b) => b.eventYear - a.eventYear);

  const currentRow = rows.find((r) => r.isCurrent)!;

  return (
    <div className="mb-8">
      <h2 className="mb-3 text-xl font-semibold">Race History at {raceName}</h2>
      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Year</TableHead>
              <TableHead className="text-right">Finish Time</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Overall</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Gender</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Division</TableHead>
              <TableHead className="text-center">Net Passes</TableHead>
              <TableHead className="hidden sm:table-cell" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              // Compute deltas vs the current year for historical rows.
              // All three deltas describe the current race relative to the
              // historical row: positive = current was better (faster time,
              // higher rank, more net passes).
              const timeDeltaSecs =
                !row.isCurrent && row.finishSeconds != null && currentRow.finishSeconds != null
                  ? row.finishSeconds - currentRow.finishSeconds
                  : null;
              const rankDelta =
                !row.isCurrent && row.overallRank != null && currentRow.overallRank != null
                  ? row.overallRank - currentRow.overallRank
                  : null;
              const netDelta =
                !row.isCurrent && row.net != null && currentRow.net != null
                  ? currentRow.net - row.net
                  : null;

              return (
                <TableRow
                  key={`${row.eventYear}-${row.bib}`}
                  className={row.isCurrent ? "bg-muted/30 font-medium" : undefined}
                >
                  <TableCell>
                    {/* On phones the year is the link: there's no room for the View column. */}
                    {row.isCurrent ? (
                      row.eventYear
                    ) : (
                      <Link
                        href={`/events/${slug}/${row.eventYear}/${row.bib}`}
                        className="text-primary-text font-medium underline underline-offset-4 sm:hidden"
                      >
                        {row.eventYear}
                      </Link>
                    )}
                    {!row.isCurrent && <span className="hidden sm:inline">{row.eventYear}</span>}{" "}
                    {row.isCurrent && (
                      <span className="text-muted-foreground text-xs font-normal">(this race)</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm tabular-nums">
                    {row.finishTime ?? (row.status === "FIN" ? "—" : row.status)}
                    {timeDeltaSecs !== null && (
                      <div
                        className={`text-xs font-normal ${timeDeltaSecs > 0 ? "text-gain" : timeDeltaSecs < 0 ? "text-loss" : "text-muted-foreground"}`}
                      >
                        {timeDeltaSecs > 0
                          ? `▲ ${formatSeconds(Math.abs(timeDeltaSecs))} faster`
                          : timeDeltaSecs < 0
                            ? `▼ ${formatSeconds(Math.abs(timeDeltaSecs))} slower`
                            : "same time"}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="hidden text-right tabular-nums sm:table-cell">
                    {rankLabel(row.overallRank) ?? "—"}
                    {rankDelta !== null && (
                      <div
                        className={`text-xs font-normal ${rankDelta > 0 ? "text-gain" : rankDelta < 0 ? "text-loss" : "text-muted-foreground"}`}
                      >
                        {rankDelta > 0
                          ? `↑ ${rankDelta.toLocaleString()} places`
                          : rankDelta < 0
                            ? `↓ ${Math.abs(rankDelta).toLocaleString()} places`
                            : "same rank"}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="hidden text-right tabular-nums sm:table-cell">
                    {rankLabel(row.genderRank) ?? "—"}
                  </TableCell>
                  <TableCell className="hidden text-right tabular-nums sm:table-cell">
                    {rankLabel(row.divisionRank) ?? "—"}
                  </TableCell>
                  <TableCell className={`text-center font-bold tabular-nums ${netColor(row.net)}`}>
                    {netLabel(row.net)}
                    {netDelta !== null && (
                      <div
                        className={`text-xs font-normal ${netDelta > 0 ? "text-gain" : netDelta < 0 ? "text-loss" : "text-muted-foreground"}`}
                      >
                        {netDelta > 0
                          ? `+${netDelta} more`
                          : netDelta < 0
                            ? `${netDelta} fewer`
                            : "same"}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="hidden text-right sm:table-cell">
                    {!row.isCurrent && (
                      <Link
                        href={`/events/${slug}/${row.eventYear}/${row.bib}`}
                        className="text-muted-foreground hover:text-foreground hover:bg-muted inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium transition-colors"
                      >
                        View {row.eventYear} →
                      </Link>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
