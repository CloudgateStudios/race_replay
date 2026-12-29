import type { Gender } from "@/generated/prisma/client";

/** The parts of a result used to tell whether two results are the same person. */
export interface MatchableResult {
  gender: Gender;
  division: string;
  country: string;
  event: { year: number };
}

/** Whether a normalized name can identify someone at all. */
export function isMatchableName(name: string | null): name is string {
  return !!name && !name.startsWith("anonym");
}

/** The age group in a division such as "M35-39" or "Male 80-up", if it has one. */
export function parseAgeGroup(division: string): { min: number; max: number } | null {
  const range = division.match(/(\d{2})\s*-\s*(\d{2})(?!\d)/);
  if (range) return { min: Number(range[1]), max: Number(range[2]) };
  const over = division.match(/(\d{2})\s*(?:-\s*up|\+)/i);
  if (over) return { min: Number(over[1]), max: 110 };
  const under = division.match(/\bunder\s*(\d{2})/i);
  if (under) return { min: 0, max: Number(under[1]) - 1 };
  return null;
}

type AgeMatch = "fits" | "conflicts" | "unknown";

/** Whether two results' age groups allow for the same birth year. */
export function compareAges(a: MatchableResult, b: MatchableResult): AgeMatch {
  const ageA = parseAgeGroup(a.division);
  const ageB = parseAgeGroup(b.division);
  if (!ageA || !ageB) return "unknown";
  const earliest = Math.max(a.event.year - ageA.max, b.event.year - ageB.max);
  const latest = Math.min(a.event.year - ageA.min, b.event.year - ageB.min);
  // One year of slack: some races use age on race day, others at year end.
  return earliest <= latest + 1 ? "fits" : "conflicts";
}

function gendersConflict(a: MatchableResult, b: MatchableResult) {
  return a.gender !== b.gender && a.gender !== "Unknown" && b.gender !== "Unknown";
}

/**
 * Picks the results that belong to the same person as `athlete`, at most one
 * per year. `namesakes` must be every other result with the same normalized
 * name in the race, including the athlete's own year, so that names shared by
 * several people can be spotted. When it isn't clear who a result belongs to,
 * it is left out.
 *
 * Country only settles ties: people often list a different one between years.
 */
export function pickSameAthlete<T extends MatchableResult>(
  athlete: MatchableResult,
  namesakes: T[]
): T[] {
  const candidates = namesakes.filter((n) => !gendersConflict(athlete, n));
  const people = [athlete, ...candidates];
  const nameIsShared = people.some((a, i) =>
    people.slice(i + 1).some((b) => compareAges(a, b) === "conflicts")
  );

  const byYear = new Map<number, T[]>();
  for (const candidate of candidates) {
    const age = compareAges(athlete, candidate);
    if (age === "conflicts") continue;
    // Without an age group, only the name is left to go on.
    if (age === "unknown" && nameIsShared) continue;
    const { year } = candidate.event;
    byYear.set(year, [...(byYear.get(year) ?? []), candidate]);
  }

  // Someone else in this same event fits just as well, so there is no telling
  // which of the two the other years belong to.
  if (byYear.has(athlete.event.year)) return [];

  return [...byYear.values()].flatMap((matches) => {
    if (matches.length === 1) return matches;
    const sameCountry = matches.filter((m) => m.country && m.country === athlete.country);
    return sameCountry.length === 1 ? sameCountry : [];
  });
}
