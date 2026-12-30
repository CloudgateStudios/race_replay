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

/** A result from any race, for sorting namesakes into people. */
export interface CrossRaceResult extends MatchableResult {
  event: { id: number; year: number };
}

/** Relay entries carry a team's name, not a person's. Some sources cut the word short. */
// cspell:ignore rela
export function isRelay(division: string): boolean {
  return /rela/i.test(division);
}

function groupBy<T, K>(items: T[], key: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) groups.set(key(item), [...(groups.get(key(item)) ?? []), item]);
  return groups;
}

/** Nobody races the same event twice, so a repeated event means several people. */
function repeatsEvent(results: CrossRaceResult[]): boolean {
  return new Set(results.map((r) => r.event.id)).size < results.length;
}

/** Splits results that must be several people by country, dropping those that stay unclear. */
function splitByCountry<T extends CrossRaceResult>(results: T[]): T[][] {
  if (!repeatsEvent(results)) return [results];
  const withCountry = results.filter((r) => r.country);
  return [...groupBy(withCountry, (r) => r.country).values()].filter((g) => !repeatsEvent(g));
}

/**
 * Finds the largest sets of results that could share a birth year. A result in
 * more than one set could belong to either person, so it is left out of both.
 */
function groupByAge<T extends CrossRaceResult>(results: T[]): T[][] {
  // Ages are ranges of birth years, so every set of results that all fit each
  // other shares the latest "earliest birth year" of one of its members.
  const earliest = (r: T) => r.event.year - parseAgeGroup(r.division)!.max;
  const sets = results.map((anchor) =>
    results.filter((r) => earliest(r) <= earliest(anchor) && compareAges(r, anchor) === "fits")
  );
  const largest = sets.filter(
    (set, i) =>
      !sets.some(
        (other, j) =>
          (other.length > set.length || (other.length === set.length && j < i)) &&
          set.every((r) => other.includes(r))
      )
  );
  return largest
    .map((set) => set.filter((r) => largest.filter((other) => other.includes(r)).length === 1))
    .filter((set) => set.length > 0);
}

function groupOneGender<T extends CrossRaceResult>(results: T[]): T[][] {
  const { dated = [], undated = [] } = Object.fromEntries(
    groupBy(results, (r) => (parseAgeGroup(r.division) ? "dated" : "undated"))
  );
  if (dated.length === 0) return undated.length > 0 ? splitByCountry(undated) : [];

  const people = groupByAge(dated).flatMap(splitByCountry);
  // Without an age group, only the name is left to go on, so it has to belong
  // to one person.
  const isOnePerson = people.length === 1 && people[0].length === dated.length;
  if (isOnePerson && !repeatsEvent(results)) return [results];
  return people;
}

/**
 * Sorts every result with the same normalized name, from all races, into one
 * group per person. Results that can't be placed with confidence are left out.
 */
export function groupByPerson<T extends CrossRaceResult>(namesakes: T[]): T[][] {
  const results = namesakes.filter((r) => !isRelay(r.division));
  const known = results.filter((r) => r.gender !== "Unknown");
  const byGender = groupBy(known, (r) => r.gender);
  // An unknown gender only matters when the name is used by more than one.
  return byGender.size > 1
    ? [...byGender.values()].flatMap(groupOneGender)
    : groupOneGender(results);
}
