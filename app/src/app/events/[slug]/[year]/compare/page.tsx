import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Gender } from "@/generated/prisma/client";
import { getAthlete, getEvent } from "@/lib/events";
import { first } from "@/lib/search-params";
import { AthletePicker } from "./athlete-picker";
import { ComparisonView } from "./comparison-view";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ slug: string; year: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params, searchParams }: Props) {
  const { slug, year } = await params;
  const sp = await searchParams;
  const a = first(sp.a);
  const b = first(sp.b);
  const event = a && b ? await getEvent(slug, parseInt(year, 10)) : null;
  if (!event) return { title: "Compare Athletes", robots: { index: false } };
  const race = event.race;
  const title = `Compare · ${race.name} ${year}`;
  return {
    title,
    description: `Side-by-side leg breakdown for bibs ${a} and ${b} at ${race.name} ${year}.`,
    robots: { index: false },
  };
}

export default async function ComparePage({ params, searchParams }: Props) {
  const { slug, year: yearStr } = await params;
  const sp = await searchParams;
  const bibA = first(sp.a);
  const bibB = first(sp.b);
  const q = first(sp.q) ?? "";
  const genderParam = first(sp.gender) ?? "";
  const division = first(sp.division) ?? "";
  const gender = (Object.values(Gender) as string[]).includes(genderParam)
    ? (genderParam as Gender)
    : null;
  const year = parseInt(yearStr, 10);
  if (isNaN(year)) notFound();

  const event = await getEvent(slug, year);
  if (!event) notFound();
  const race = event.race;

  // If we have both bibs, load them; otherwise show the picker
  const [athleteA, athleteB] = await Promise.all([
    bibA ? getAthlete(event.id, bibA) : null,
    bibB ? getAthlete(event.id, bibB) : null,
  ]);

  return (
    <div>
      <Breadcrumbs
        items={[
          { label: race.name, href: `/events/${slug}` },
          { label: String(year), href: `/events/${slug}/${year}` },
          { label: "Compare" },
        ]}
      />

      <div className="mt-3 mb-8">
        <h1 className="text-4xl font-bold tracking-tight">Compare Athletes</h1>
        <p className="text-muted-foreground mt-1">
          {race.name} · {year}
        </p>
      </div>

      {/* Athlete picker — shown when one or both bibs are missing */}
      {(!athleteA || !athleteB) && (
        <AthletePicker
          slug={slug}
          year={year}
          event={event}
          bibA={bibA}
          bibB={bibB}
          athleteAName={athleteA?.name}
          athleteBName={athleteB?.name}
          q={q}
          gender={gender}
          division={division}
        />
      )}

      {/* Comparison table — shown when both athletes are loaded */}
      {athleteA && athleteB && (
        <ComparisonView slug={slug} year={year} athleteA={athleteA} athleteB={athleteB} />
      )}
    </div>
  );
}
