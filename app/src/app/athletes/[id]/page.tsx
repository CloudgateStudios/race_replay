import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { StatCard } from "@/components/stat-card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { careerStats } from "@/lib/career";
import {
  formatDate,
  netColor,
  netLabel,
  overallNet,
  rankLabel,
  yearsLabel,
} from "@/lib/formatting";
import { getProfile } from "@/lib/profiles";
import { BASE_URL, CONTACT_EMAIL } from "@/lib/site";

export const revalidate = 604800;

interface Props {
  params: Promise<{ id: string }>;
}

// Prerender nothing at build time, but opt in to caching: without
// generateStaticParams, Next.js ignores `revalidate` on a dynamic route and
// renders it on every request.
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const profile = await getProfile(id);
  if (!profile) return { title: "Not Found" };
  const count = profile.appearances.length;
  const title = `${profile.displayName} · Race results`;
  const description = `${profile.displayName}'s ${count} race result${count === 1 ? "" : "s"} on Race Replay, with finish times, ranks and net passes.`;
  return {
    title,
    description,
    openGraph: { siteName: "Race Replay", title, description },
    // Results are matched by name and age, so a profile can be wrong. Keep them
    // out of search results for people's names.
    robots: { index: false },
  };
}

export default async function ProfilePage({ params }: Props) {
  const { id } = await params;
  const profile = await getProfile(id);
  if (!profile) notFound();

  const results = profile.appearances;
  const stats = careerStats(results);
  const reportHref = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
    `Athlete profile ${profile.id}`
  )}&body=${encodeURIComponent(`${BASE_URL}/athletes/${profile.id}\n\nWhat's wrong:\n`)}`;

  return (
    <div>
      <Breadcrumbs items={[{ label: profile.displayName }]} />

      <div className="mt-3 mb-8">
        <h1 className="text-4xl font-bold tracking-tight">{profile.displayName}</h1>
        <div className="mt-3 flex flex-wrap gap-2">
          {profile.gender !== "Unknown" && <Badge variant="secondary">{profile.gender}</Badge>}
          {profile.country && <Badge variant="outline">{profile.country}</Badge>}
        </div>
      </div>

      <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="Races" value={String(stats.races)} />
        <StatCard label="Finishes" value={String(stats.finishes)} />
        <StatCard label="Years" value={yearsLabel(stats.years)} />
        <StatCard
          label="Net Passes"
          detail="Finished races"
          value={stats.net == null ? null : netLabel(stats.net)}
        />
      </div>

      <h2 className="mb-3 text-xl font-semibold">Results</h2>
      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Race</TableHead>
              <TableHead className="hidden sm:table-cell">Division</TableHead>
              <TableHead className="text-right">Finish Time</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Overall</TableHead>
              <TableHead className="text-center whitespace-normal sm:whitespace-nowrap">
                Net Passes
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {results.map((result) => {
              const { race, year, date } = result.event;
              const net = overallNet(result.status, result.segments);
              return (
                <TableRow key={result.id}>
                  <TableCell className="whitespace-normal">
                    <Link
                      href={`/events/${race.slug}/${year}/${encodeURIComponent(result.bib)}`}
                      className="hover:text-primary-text font-medium underline underline-offset-4 transition-colors"
                    >
                      {race.name}
                    </Link>
                    <div className="text-muted-foreground text-xs">{formatDate(date, "short")}</div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">{result.division || "—"}</TableCell>
                  <TableCell className="text-right font-mono text-sm tabular-nums">
                    {result.finishTime ?? (result.status === "FIN" ? "—" : result.status)}
                  </TableCell>
                  <TableCell className="hidden text-right tabular-nums sm:table-cell">
                    {rankLabel(result.overallRank) ?? "—"}
                  </TableCell>
                  <TableCell className={`text-center font-bold tabular-nums ${netColor(net)}`}>
                    {netLabel(net)}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <p className="text-muted-foreground mt-4 text-sm">
        Results are matched by name and age group, so some may be missing or belong to someone else.{" "}
        <a
          href={reportHref}
          className="hover:text-foreground underline underline-offset-4 transition-colors"
        >
          Something wrong?
        </a>
      </p>
    </div>
  );
}
