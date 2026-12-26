import Link from "next/link";
import { notFound } from "next/navigation";
import { getAthlete, getEvent } from "@/lib/events";
import {
  formatSeconds,
  netColor,
  netLabel,
  passCount,
  rankLabel,
  statusLabel,
  sumNet,
} from "@/lib/formatting";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Badge } from "@/components/ui/badge";
import { ShareButton } from "@/components/share-button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getRaceHistory, RaceHistory } from "./race-history";

export const revalidate = 3600;

interface Props {
  params: Promise<{ slug: string; year: string; bib: string }>;
}

// Prerender nothing at build time, but opt in to caching: without
// generateStaticParams, Next.js ignores `revalidate` on a dynamic route and
// renders it on every request.
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props) {
  const { slug, year, bib } = await params;
  const event = await getEvent(slug, parseInt(year, 10));
  if (!event) return { title: "Not Found" };
  const race = event.race;
  const athlete = await getAthlete(event.id, bib);
  const athleteName = athlete?.name ?? `Bib ${bib}`;
  const rankStr = athlete?.overallRank ? `#${athlete.overallRank} overall` : null;
  const timeStr = athlete?.finishTime ?? null;
  const parts = [rankStr, timeStr].filter(Boolean);
  // Include race + year in the title so the full string hits ~50 chars in SERP
  // e.g. "Jeremy MacLean · IM 70.3 Chattanooga 2026 — Race Replay"
  const title = `${athleteName} · ${race.name} ${year}`;
  const description = `${athleteName} at ${race.name} ${year}${parts.length ? ` — ${parts.join(", ")}` : ""}. See leg-by-leg passing data on Race Replay.`;
  return {
    title,
    description,
    openGraph: { siteName: "Race Replay", title, description },
  };
}

export default async function AthletePage({ params }: Props) {
  const { slug, year: yearStr, bib } = await params;
  const year = parseInt(yearStr, 10);
  if (isNaN(year)) notFound();

  const event = await getEvent(slug, year);
  if (!event) notFound();
  const race = event.race;

  const athlete = await getAthlete(event.id, bib);
  if (!athlete) notFound();

  const raceHistory = await getRaceHistory(athlete, race.id, year);
  const totalNet = sumNet(athlete.segments);
  const totalPassed = athlete.segments.reduce((sum, s) => sum + (s.gained ?? 0), 0);
  const totalLost = athlete.segments.reduce((sum, s) => sum + (s.lost ?? 0), 0);
  const status = statusLabel(athlete.status);

  // Pre-compute cumulative times in segment display order so we can reference
  // them by index in the render — avoids mutating a variable inside JSX which
  // triggers the react-hooks/immutability lint rule.
  // If any leg time is null the running total resets to null for that row and
  // all subsequent rows, mirroring the chain-break logic in the pipeline.
  const cumulativeTimes: (number | null)[] = [];
  let running: number | null = 0;
  for (const seg of athlete.segments) {
    if (seg.timeSeconds != null && running !== null) {
      running += seg.timeSeconds;
    } else {
      running = null;
    }
    cumulativeTimes.push(running);
  }

  return (
    <div>
      <Breadcrumbs
        items={[
          { label: race.name, href: `/events/${slug}` },
          { label: String(year), href: `/events/${slug}/${year}` },
          { label: `Bib ${bib}` },
        ]}
      />

      {/* Athlete header */}
      <div className="mt-3 mb-8">
        <div className="flex items-start justify-between gap-4">
          <h1 className="text-4xl font-bold tracking-tight">{athlete.name}</h1>
          <div className="flex items-center gap-2">
            <Link
              href={`/events/${slug}/${year}/compare?a=${athlete.bib}`}
              className="text-muted-foreground hover:text-foreground hover:bg-muted inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors"
            >
              Compare
            </Link>
            <ShareButton
              athleteName={athlete.name}
              raceName={race.name}
              year={year}
              passes={totalPassed}
              finishTime={athlete.finishTime}
              isTriathlon={event.type === "TRIATHLON"}
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge variant="secondary">Bib {athlete.bib}</Badge>
          {status && <Badge variant="outline">{status}</Badge>}
        </div>
      </div>

      {/* Rank summary — gender/division label includes the category value */}
      <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard
          label="Finish Time"
          value={athlete.finishTime ?? (status ? athlete.status : null)}
        />
        <StatCard label="Overall Rank" value={rankLabel(athlete.overallRank)} />
        <StatCard
          label="Gender Rank"
          detail={athlete.gender}
          value={rankLabel(athlete.genderRank)}
        />
        <StatCard
          label="Division Rank"
          detail={athlete.division}
          value={rankLabel(athlete.divisionRank)}
        />
      </div>

      {raceHistory.length > 0 && (
        <RaceHistory
          slug={slug}
          raceName={race.name}
          year={year}
          athlete={athlete}
          history={raceHistory}
        />
      )}

      {/* Passing breakdown */}
      <h2 className="mb-3 text-xl font-semibold">Leg-by-Leg Passing</h2>
      <div className="mb-8 overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Leg</TableHead>
              <TableHead className="text-right">Leg Time</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Total Time</TableHead>
              <TableHead className="text-gain text-center">Passed</TableHead>
              <TableHead className="text-loss text-center whitespace-normal sm:whitespace-nowrap">
                Got Passed
              </TableHead>
              <TableHead className="text-center">Net</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {athlete.segments.map((as, i) => (
              <TableRow key={as.segmentId}>
                <TableCell className="font-medium">{as.segment.name}</TableCell>
                <TableCell className="text-right font-mono text-sm tabular-nums">
                  {formatSeconds(as.timeSeconds)}
                </TableCell>
                <TableCell className="text-muted-foreground hidden text-right font-mono text-sm tabular-nums sm:table-cell">
                  {cumulativeTimes[i] != null ? formatSeconds(cumulativeTimes[i]) : "—"}
                </TableCell>
                <TableCell
                  className={`text-center font-medium tabular-nums ${as.gained ? "text-gain" : ""}`}
                >
                  {passCount(as.gained, "+")}
                </TableCell>
                <TableCell
                  className={`text-center font-medium tabular-nums ${as.lost ? "text-loss" : ""}`}
                >
                  {passCount(as.lost, "-")}
                </TableCell>
                <TableCell className={`text-center font-bold tabular-nums ${netColor(as.net)}`}>
                  {netLabel(as.net)}
                </TableCell>
              </TableRow>
            ))}
            <TableRow className="bg-muted/30 border-t-2">
              {/* Without a finish, the totals only cover the legs with data. */}
              <TableCell className="font-bold">{status ? "Legs recorded" : "Overall"}</TableCell>
              <TableCell className="text-right font-mono text-sm font-bold tabular-nums">
                <span className="sm:hidden">{athlete.finishTime ?? "—"}</span>
              </TableCell>
              <TableCell className="hidden text-right font-mono text-sm font-bold tabular-nums sm:table-cell">
                {athlete.finishTime ?? "—"}
              </TableCell>
              <TableCell
                className={`text-center font-bold tabular-nums ${totalPassed ? "text-gain" : ""}`}
              >
                {passCount(totalPassed, "+")}
              </TableCell>
              <TableCell
                className={`text-center font-bold tabular-nums ${totalLost ? "text-loss" : ""}`}
              >
                {passCount(totalLost, "-")}
              </TableCell>
              <TableCell
                className={`text-center text-lg font-bold tabular-nums ${netColor(totalNet)}`}
              >
                {netLabel(totalNet)}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>

      <Link
        href={`/events/${slug}/${year}`}
        className="text-muted-foreground hover:text-foreground text-sm"
      >
        ← Back to {race.name} {year} results
      </Link>
    </div>
  );
}

function StatCard({
  label,
  detail,
  value,
}: {
  label: string;
  detail?: string;
  value: string | null;
}) {
  return (
    <div className="bg-card flex flex-col justify-between rounded-xl border p-4 shadow-sm">
      <div>
        <p className="text-muted-foreground text-sm">{label}</p>
        {detail && <p className="text-muted-foreground text-xs">{detail}</p>}
      </div>
      <p
        className={`mt-1 text-2xl font-bold tabular-nums ${value == null ? "text-muted-foreground" : ""}`}
      >
        {value ?? "—"}
      </p>
    </div>
  );
}
