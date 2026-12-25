import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AthleteWithSegments } from "@/lib/events";
import { formatSeconds, netColor, netLabel, sumNet } from "@/lib/formatting";

/** Side-by-side cards and leg-by-leg table for two athletes. */
export function ComparisonView({
  slug,
  year,
  athleteA,
  athleteB,
}: {
  slug: string;
  year: number;
  athleteA: AthleteWithSegments;
  athleteB: AthleteWithSegments;
}) {
  const netA = sumNet(athleteA.segments);
  const netB = sumNet(athleteB.segments);

  // Total race time from segment seconds (null if any segment is missing)
  const totalSecondsA = athleteA.segments.every((s) => s.timeSeconds != null)
    ? athleteA.segments.reduce((s, seg) => s + (seg.timeSeconds ?? 0), 0)
    : null;
  const totalSecondsB = athleteB.segments.every((s) => s.timeSeconds != null)
    ? athleteB.segments.reduce((s, seg) => s + (seg.timeSeconds ?? 0), 0)
    : null;
  const totalDelta =
    totalSecondsA != null && totalSecondsB != null ? totalSecondsA - totalSecondsB : null;

  // Build segment rows aligned by segment name
  const segNames = athleteA.segments.map((s) => s.segment.name);

  const segMapA = new Map(athleteA.segments.map((s) => [s.segment.name, s]));
  const segMapB = new Map(athleteB.segments.map((s) => [s.segment.name, s]));

  return (
    <div className="space-y-8">
      {/* Header cards */}
      <div className="grid grid-cols-2 gap-4">
        <AthleteCard athlete={athleteA} net={netA} color="blue" slug={slug} year={year} />
        <AthleteCard athlete={athleteB} net={netB} color="orange" slug={slug} year={year} />
      </div>

      {/* Leg-by-leg breakdown */}
      <div>
        <h2 className="mb-3 text-xl font-semibold">Leg-by-Leg Breakdown</h2>
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Leg</TableHead>
                <TableHead className="text-right text-blue-500">
                  {athleteA.name.split(" ")[0]} Time
                </TableHead>
                <TableHead className="text-right text-orange-500">
                  {athleteB.name.split(" ")[0]} Time
                </TableHead>
                <TableHead className="hidden text-right sm:table-cell">Δ Time</TableHead>
                <TableHead className="hidden text-center text-blue-500 sm:table-cell">
                  A Net
                </TableHead>
                <TableHead className="hidden text-center text-orange-500 sm:table-cell">
                  B Net
                </TableHead>
                <TableHead className="text-center">Winner</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {segNames.map((name) => {
                const sA = segMapA.get(name);
                const sB = segMapB.get(name);
                const tA = sA?.timeSeconds ?? null;
                const tB = sB?.timeSeconds ?? null;
                const delta = tA != null && tB != null ? tA - tB : null;
                const winner = delta == null ? null : delta < 0 ? "A" : delta > 0 ? "B" : "tie";

                return (
                  <TableRow key={name}>
                    <TableCell className="font-medium">{name}</TableCell>
                    <TableCell
                      className={`text-right font-mono tabular-nums ${winner === "A" ? "font-bold text-blue-500" : ""}`}
                    >
                      {formatSeconds(tA)}
                    </TableCell>
                    <TableCell
                      className={`text-right font-mono tabular-nums ${winner === "B" ? "font-bold text-orange-500" : ""}`}
                    >
                      {formatSeconds(tB)}
                    </TableCell>
                    <TableCell className="hidden text-right font-mono text-sm tabular-nums sm:table-cell">
                      {delta == null ? (
                        "—"
                      ) : delta === 0 ? (
                        "even"
                      ) : delta < 0 ? (
                        <span className="text-blue-500">A +{formatSeconds(Math.abs(delta))}</span>
                      ) : (
                        <span className="text-orange-500">B +{formatSeconds(Math.abs(delta))}</span>
                      )}
                    </TableCell>
                    <TableCell
                      className={`hidden text-center font-medium tabular-nums sm:table-cell ${netColor(sA?.net ?? null)}`}
                    >
                      {netLabel(sA?.net ?? null)}
                    </TableCell>
                    <TableCell
                      className={`hidden text-center font-medium tabular-nums sm:table-cell ${netColor(sB?.net ?? null)}`}
                    >
                      {netLabel(sB?.net ?? null)}
                    </TableCell>
                    <TableCell className="text-center">
                      {winner === "A" && <span className="font-bold text-blue-500">A</span>}
                      {winner === "B" && <span className="font-bold text-orange-500">B</span>}
                      {winner === "tie" && (
                        <span className="text-muted-foreground text-sm">tie</span>
                      )}
                      {winner === null && "—"}
                    </TableCell>
                  </TableRow>
                );
              })}

              {/* Totals row — time cells highlight the faster finisher, like
                  the per-leg rows; the Winner column stays net-based. */}
              <TableRow className="bg-muted/30 border-t-2 font-bold">
                <TableCell>Overall</TableCell>
                <TableCell
                  className={`text-right font-mono tabular-nums ${totalDelta != null && totalDelta < 0 ? "text-blue-500" : ""}`}
                >
                  {athleteA.finishTime ?? "—"}
                </TableCell>
                <TableCell
                  className={`text-right font-mono tabular-nums ${totalDelta != null && totalDelta > 0 ? "text-orange-500" : ""}`}
                >
                  {athleteB.finishTime ?? "—"}
                </TableCell>
                <TableCell className="hidden text-right font-mono text-sm tabular-nums sm:table-cell">
                  {totalDelta == null ? (
                    "—"
                  ) : totalDelta === 0 ? (
                    "even"
                  ) : totalDelta < 0 ? (
                    <span className="text-blue-500">A +{formatSeconds(Math.abs(totalDelta))}</span>
                  ) : (
                    <span className="text-orange-500">
                      B +{formatSeconds(Math.abs(totalDelta))}
                    </span>
                  )}
                </TableCell>
                <TableCell
                  className={`hidden text-center tabular-nums sm:table-cell ${netColor(netA)}`}
                >
                  {netLabel(netA)}
                </TableCell>
                <TableCell
                  className={`hidden text-center tabular-nums sm:table-cell ${netColor(netB)}`}
                >
                  {netLabel(netB)}
                </TableCell>
                <TableCell className="text-center">
                  {netA > netB ? (
                    <span className="text-blue-500">A</span>
                  ) : netB > netA ? (
                    <span className="text-orange-500">B</span>
                  ) : (
                    <span className="text-muted-foreground text-sm">tie</span>
                  )}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-2">
        <Link
          href={`/events/${slug}/${year}/compare?a=${athleteB.bib}&b=${athleteA.bib}`}
          className="hover:bg-muted inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors"
        >
          ⇄ Swap A and B
        </Link>
        <Link
          href={`/events/${slug}/${year}/compare?a=${athleteA.bib}`}
          className="hover:bg-muted inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors"
        >
          Change Athlete B
        </Link>
        <Link
          href={`/events/${slug}/${year}/compare`}
          className="text-muted-foreground hover:bg-muted inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors"
        >
          Start over
        </Link>
      </div>
    </div>
  );
}

function AthleteCard({
  athlete,
  net,
  color,
  slug,
  year,
}: {
  athlete: AthleteWithSegments;
  net: number;
  color: "blue" | "orange";
  slug: string;
  year: number;
}) {
  const border = color === "blue" ? "border-blue-500/40" : "border-orange-500/40";
  const label = color === "blue" ? "A" : "B";
  const labelColor = color === "blue" ? "text-blue-500" : "text-orange-500";
  const labelBg = color === "blue" ? "bg-blue-500/10" : "bg-orange-500/10";

  return (
    <div className={`bg-card rounded-xl border-2 p-5 shadow-sm ${border}`}>
      <div className="mb-3 flex items-start justify-between">
        <span className={`rounded-md px-2 py-0.5 text-xs font-black ${labelBg} ${labelColor}`}>
          {label}
        </span>
        <Link
          href={`/events/${slug}/${year}/${athlete.bib}`}
          className="text-muted-foreground hover:text-foreground text-xs transition-colors"
        >
          View detail →
        </Link>
      </div>
      <h3 className="text-xl leading-tight font-bold">{athlete.name}</h3>
      <div className="mt-1 flex flex-wrap gap-1">
        {athlete.division && <Badge variant="secondary">{athlete.division}</Badge>}
        {athlete.country && <Badge variant="outline">{athlete.country}</Badge>}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Stat
          label="Rank"
          value={athlete.overallRank ? `#${athlete.overallRank.toLocaleString()}` : "—"}
        />
        <Stat label="Net" value={netLabel(net)} color={netColor(net)} />
        <div className="col-span-2">
          <Stat label="Finish" value={athlete.finishTime ?? "—"} mono />
        </div>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  mono,
  color,
}: {
  label: string;
  value: string;
  mono?: boolean;
  color?: string;
}) {
  return (
    <div>
      <p className="text-muted-foreground text-xs">{label}</p>
      <p
        className={`mt-0.5 text-lg font-bold tabular-nums ${mono ? "font-mono" : ""} ${color ?? ""}`}
      >
        {value}
      </p>
    </div>
  );
}
