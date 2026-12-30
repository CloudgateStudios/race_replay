import Link from "next/link";
import { CompareButton } from "@/components/compare-button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { CompareAthlete } from "@/lib/compare";
import { formatSeconds, netColor, netLabel, overallNet, parseTime } from "@/lib/formatting";

/** Side-by-side cards and leg-by-leg table for two athletes. */
export function ComparisonView({
  slug,
  year,
  athleteA,
  athleteB,
}: {
  slug: string;
  year: number;
  athleteA: CompareAthlete;
  athleteB: CompareAthlete;
}) {
  const netA = overallNet(athleteA.status, athleteA.segments);
  const netB = overallNet(athleteB.status, athleteB.segments);

  // Official finish times decide the overall winner. Leg times can be missing
  // a split, and their rounding can disagree with the official time.
  const finishA = athleteA.status === "FIN" ? parseTime(athleteA.finishTime) : null;
  const finishB = athleteB.status === "FIN" ? parseTime(athleteB.finishTime) : null;
  const totalDelta = finishA != null && finishB != null ? finishA - finishB : null;

  // Build segment rows aligned by segment name
  const segNames = athleteA.segments.map((s) => s.name);

  const segMapA = new Map(athleteA.segments.map((s) => [s.name, s]));
  const segMapB = new Map(athleteB.segments.map((s) => [s.name, s]));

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
                <TableHead className="text-side-a text-right">
                  {athleteA.name.split(" ")[0]} Time
                </TableHead>
                <TableHead className="text-side-b text-right">
                  {athleteB.name.split(" ")[0]} Time
                </TableHead>
                <TableHead className="hidden text-right sm:table-cell">Time Gap</TableHead>
                <TableHead className="text-side-a hidden text-center sm:table-cell">
                  A Net
                </TableHead>
                <TableHead className="text-side-b hidden text-center sm:table-cell">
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
                      className={`text-right font-mono tabular-nums ${winner === "A" ? "text-side-a font-bold" : ""}`}
                    >
                      {formatSeconds(tA)}
                    </TableCell>
                    <TableCell
                      className={`text-right font-mono tabular-nums ${winner === "B" ? "text-side-b font-bold" : ""}`}
                    >
                      {formatSeconds(tB)}
                    </TableCell>
                    <TableCell className="hidden text-right font-mono text-sm tabular-nums sm:table-cell">
                      <Gap delta={delta} />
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
                      <Winner delta={delta} />
                    </TableCell>
                  </TableRow>
                );
              })}

              {/* Totals row — time cells highlight the faster finisher, like
                  the per-leg rows. */}
              <TableRow className="bg-muted/30 border-t-2 font-bold">
                <TableCell>Overall</TableCell>
                <TableCell
                  className={`text-right font-mono tabular-nums ${totalDelta != null && totalDelta < 0 ? "text-side-a" : ""}`}
                >
                  {athleteA.finishTime ?? "—"}
                </TableCell>
                <TableCell
                  className={`text-right font-mono tabular-nums ${totalDelta != null && totalDelta > 0 ? "text-side-b" : ""}`}
                >
                  {athleteB.finishTime ?? "—"}
                </TableCell>
                <TableCell className="hidden text-right font-mono text-sm tabular-nums sm:table-cell">
                  <Gap delta={totalDelta} />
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
                  <Winner delta={totalDelta} />
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-2">
        <CompareButton
          slug={slug}
          year={year}
          a={athleteB.bib}
          b={athleteA.bib}
          className="hover:bg-muted inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors"
        >
          ⇄ Swap A and B
        </CompareButton>
        <CompareButton
          slug={slug}
          year={year}
          a={athleteA.bib}
          className="hover:bg-muted inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors"
        >
          Change Athlete B
        </CompareButton>
        <CompareButton
          slug={slug}
          year={year}
          className="text-muted-foreground hover:bg-muted inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors"
        >
          Start over
        </CompareButton>
      </div>
    </div>
  );
}

/** Who was faster, by the time difference A − B. */
function Winner({ delta }: { delta: number | null }) {
  if (delta == null) return "—";
  if (delta === 0) return <span className="text-muted-foreground text-sm font-normal">tie</span>;
  return delta < 0 ? (
    <span className="text-side-a font-bold">A</span>
  ) : (
    <span className="text-side-b font-bold">B</span>
  );
}

/** How much faster the winner was, by the time difference A − B. */
function Gap({ delta }: { delta: number | null }) {
  if (delta == null) return "—";
  if (delta === 0) return "even";
  return (
    <span className={delta < 0 ? "text-side-a" : "text-side-b"}>
      {delta < 0 ? "A" : "B"} by {formatSeconds(Math.abs(delta))}
    </span>
  );
}

function AthleteCard({
  athlete,
  net,
  color,
  slug,
  year,
}: {
  athlete: CompareAthlete;
  net: number | null;
  color: "blue" | "orange";
  slug: string;
  year: number;
}) {
  const border = color === "blue" ? "border-blue-500/40" : "border-orange-500/40";
  const label = color === "blue" ? "A" : "B";
  const labelColor = color === "blue" ? "text-side-a" : "text-side-b";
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
        {athlete.status !== "FIN" && <Badge variant="outline">{athlete.status}</Badge>}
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
