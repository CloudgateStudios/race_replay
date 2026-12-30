import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { getEvent, getEventSummary } from "@/lib/events";
import { CompareClient } from "./compare-client";

// One cached page per event, whichever athletes are in the URL. Don't read
// searchParams here: that would render, and query the database, on every
// request. Athletes load from /api/compare after a click.
export const revalidate = 604800;

interface Props {
  params: Promise<{ slug: string; year: string }>;
}

// Prerender nothing at build time, but opt in to caching: without
// generateStaticParams, Next.js ignores `revalidate` on a dynamic route and
// renders it on every request.
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props) {
  const { slug, year } = await params;
  const event = await getEvent(slug, parseInt(year, 10));
  if (!event) return { title: "Compare Athletes", robots: { index: false } };
  return {
    title: `Compare · ${event.race.name} ${year}`,
    description: `Side-by-side leg breakdown for two athletes at ${event.race.name} ${year}.`,
    robots: { index: false },
  };
}

export default async function ComparePage({ params }: Props) {
  const { slug, year: yearStr } = await params;
  const year = parseInt(yearStr, 10);
  if (isNaN(year)) notFound();

  const event = await getEvent(slug, year);
  if (!event) notFound();
  const race = event.race;
  const { genders, divisions } = await getEventSummary(event);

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

      <Suspense>
        <CompareClient slug={slug} year={year} genders={genders} divisions={divisions} />
      </Suspense>
    </div>
  );
}
