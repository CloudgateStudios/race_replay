/**
 * Links results to athlete profiles, one profile per person across all races.
 *
 * Ingest does this for the athletes in each event it loads. Run this script to
 * link everything already in the database, or to apply a change to the matching
 * rules (src/lib/athlete-match.ts).
 *
 * Usage (run from the app/ directory):
 *   npx tsx scripts/link-profiles.ts --dry-run   # report changes, write nothing
 *   npx tsx scripts/link-profiles.ts
 *
 * Safe to re-run: people keep their profile, and so its ID, between runs.
 */

import { config } from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient, type Gender } from "../src/generated/prisma/client";
import { groupByPerson, isMatchableName, type CrossRaceResult } from "../src/lib/athlete-match";
import { chunk } from "./ingest-batch";

export interface LinkableResult extends CrossRaceResult {
  id: number;
  name: string;
  normalizedName: string | null;
  profileId: number | null;
  event: { id: number; year: number; date: Date };
}

interface ProfileDetails {
  normalizedName: string;
  displayName: string;
  gender: Gender;
  country: string;
}

export interface ExistingProfile extends ProfileDetails {
  id: number;
}

export interface ProfilePlan {
  /** New profiles, with the results that belong to each. */
  create: { details: ProfileDetails; resultIds: number[] }[];
  update: ExistingProfile[];
  removeIds: number[];
  /** Results to move to an existing profile, or to unlink. */
  relink: { id: number; profileId: number | null }[];
  people: number;
  peopleWithSeveralResults: number;
  linkedResults: number;
}

function describePerson(normalizedName: string, results: LinkableResult[]): ProfileDetails {
  const newestFirst = [...results].sort(
    (a, b) => b.event.date.getTime() - a.event.date.getTime() || b.id - a.id
  );
  return {
    normalizedName,
    displayName: newestFirst[0].name,
    gender: newestFirst.find((r) => r.gender !== "Unknown")?.gender ?? "Unknown",
    country: newestFirst.find((r) => r.country)?.country ?? "",
  };
}

/**
 * Works out the changes needed to give each person one profile. `results` and
 * `profiles` must hold everything stored under the names being linked.
 */
export function planProfiles(results: LinkableResult[], profiles: ExistingProfile[]): ProfilePlan {
  const plan: ProfilePlan = {
    create: [],
    update: [],
    removeIds: [],
    relink: [],
    people: 0,
    peopleWithSeveralResults: 0,
    linkedResults: 0,
  };
  const profilesById = new Map(profiles.map((p) => [p.id, p]));
  const unusedIds = new Set(profilesById.keys());

  const byName = new Map<string | null, LinkableResult[]>();
  for (const result of results) {
    const namesakes = byName.get(result.normalizedName);
    if (namesakes) namesakes.push(result);
    else byName.set(result.normalizedName, [result]);
  }

  for (const [name, namesakes] of byName) {
    const people = isMatchableName(name) ? groupByPerson(namesakes) : [];

    // Each person keeps the profile that most of their results already have.
    // When profiles merge or split, the biggest share wins, then the oldest.
    const claims = people.flatMap((person, index) => {
      const counts = new Map<number, number>();
      for (const { profileId } of person) {
        if (profileId != null && profilesById.get(profileId)?.normalizedName === name) {
          counts.set(profileId, (counts.get(profileId) ?? 0) + 1);
        }
      }
      return [...counts].map(([profileId, count]) => ({ index, profileId, count }));
    });
    claims.sort((a, b) => b.count - a.count || a.profileId - b.profileId);
    const kept = new Map<number, number>();
    for (const { index, profileId } of claims) {
      if (!kept.has(index) && unusedIds.delete(profileId)) kept.set(index, profileId);
    }

    const placed = new Set<number>();
    people.forEach((person, index) => {
      plan.people++;
      if (person.length > 1) plan.peopleWithSeveralResults++;
      plan.linkedResults += person.length;
      for (const { id } of person) placed.add(id);

      const details = describePerson(name!, person);
      const profileId = kept.get(index);
      if (profileId == null) {
        plan.create.push({ details, resultIds: person.map((r) => r.id) });
        return;
      }
      const current = profilesById.get(profileId)!;
      if (
        current.displayName !== details.displayName ||
        current.gender !== details.gender ||
        current.country !== details.country
      ) {
        plan.update.push({ id: profileId, ...details });
      }
      for (const r of person) {
        if (r.profileId !== profileId) plan.relink.push({ id: r.id, profileId });
      }
    });
    for (const r of namesakes) {
      if (!placed.has(r.id) && r.profileId != null) plan.relink.push({ id: r.id, profileId: null });
    }
  }

  plan.removeIds = [...unusedIds];
  return plan;
}

async function applyPlan(tx: Prisma.TransactionClient, plan: ProfilePlan) {
  const links = [...plan.relink];
  if (plan.create.length > 0) {
    // Reserve the IDs first, so each new profile can be paired with its results.
    const ids = await tx.$queryRaw<{ id: number }[]>`
      SELECT nextval(pg_get_serial_sequence('"AthleteProfile"', 'id'))::int AS id
      FROM generate_series(1, ${plan.create.length}::int)
    `;
    await tx.athleteProfile.createMany({
      data: plan.create.map(({ details }, i) => ({ id: ids[i].id, ...details })),
    });
    plan.create.forEach(({ resultIds }, i) => {
      for (const id of resultIds) links.push({ id, profileId: ids[i].id });
    });
  }
  if (links.length > 0) {
    await tx.$executeRaw`
      UPDATE "Athlete" a SET "profileId" = l."profileId"
      FROM jsonb_to_recordset(${JSON.stringify(links)}::jsonb) AS l("id" int, "profileId" int)
      WHERE a."id" = l."id"
    `;
  }
  for (const { id, ...details } of plan.update) {
    await tx.athleteProfile.update({ where: { id }, data: details });
  }
  if (plan.removeIds.length > 0) {
    await tx.athleteProfile.deleteMany({ where: { id: { in: plan.removeIds } } });
  }
}

export interface LinkSummary {
  results: number;
  linkedResults: number;
  people: number;
  peopleWithSeveralResults: number;
  created: number;
  updated: number;
  removed: number;
  relinked: number;
}

// Names per transaction.
const BATCH_SIZE = 2000;

/** Links every result stored under the given normalized names. */
export async function linkProfiles(
  prisma: PrismaClient,
  names: string[],
  { dryRun = false } = {}
): Promise<LinkSummary> {
  const summary: LinkSummary = {
    results: 0,
    linkedResults: 0,
    people: 0,
    peopleWithSeveralResults: 0,
    created: 0,
    updated: 0,
    removed: 0,
    relinked: 0,
  };
  for (const batch of chunk([...new Set(names)], BATCH_SIZE)) {
    await prisma.$transaction(
      async (tx) => {
        // Two runs at once could each create a profile for the same person.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('link-profiles'))`;
        const results = await tx.athlete.findMany({
          where: { normalizedName: { in: batch } },
          select: {
            id: true,
            name: true,
            normalizedName: true,
            gender: true,
            division: true,
            country: true,
            profileId: true,
            event: { select: { id: true, year: true, date: true } },
          },
          orderBy: { id: "asc" },
        });
        const profiles = await tx.athleteProfile.findMany({
          where: { normalizedName: { in: batch } },
          omit: { createdAt: true },
        });
        const plan = planProfiles(results, profiles);
        if (!dryRun) await applyPlan(tx, plan);

        summary.results += results.length;
        summary.linkedResults += plan.linkedResults;
        summary.people += plan.people;
        summary.peopleWithSeveralResults += plan.peopleWithSeveralResults;
        summary.created += plan.create.length;
        summary.updated += plan.update.length;
        summary.removed += plan.removeIds.length;
        summary.relinked += plan.relink.length;
      },
      { maxWait: 60_000, timeout: 120_000 }
    );
  }
  return summary;
}

/** Links the athletes in one event, along with their results in other races. */
export async function linkEventProfiles(prisma: PrismaClient, eventId: number) {
  const athletes = await prisma.athlete.findMany({
    where: { eventId },
    select: { normalizedName: true, profile: { select: { normalizedName: true } } },
  });
  // A corrected name leaves the result on a profile under its old name, so
  // that name needs sorting out again too.
  const names = athletes.flatMap((a) => [a.normalizedName, a.profile?.normalizedName]);
  return linkProfiles(
    prisma,
    names.filter((n) => n != null)
  );
}

export function formatSummary(s: LinkSummary): string {
  return [
    `  Results:   ${s.linkedResults} of ${s.results} linked, ${s.results - s.linkedResults} left unlinked`,
    `  Profiles:  ${s.people}, of which ${s.peopleWithSeveralResults} have more than one result`,
    `  Changes:   ${s.created} profiles created, ${s.updated} updated, ${s.removed} removed; ${s.relinked} existing links changed`,
  ].join("\n");
}

async function main() {
  const args = process.argv.slice(2);
  const unknown = args.filter((a) => a !== "--dry-run");
  if (unknown.length > 0) {
    console.error(`Unknown argument: ${unknown.join(" ")}\nUsage: link-profiles.ts [--dry-run]`);
    process.exit(1);
  }
  const dryRun = args.includes("--dry-run");

  config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.env.local") });
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
  const prisma = new PrismaClient({ adapter });
  try {
    const [athletes, profiles] = await Promise.all([
      prisma.athlete.groupBy({ by: ["normalizedName"] }),
      prisma.athleteProfile.groupBy({ by: ["normalizedName"] }),
    ]);
    const names = [...athletes, ...profiles].map((r) => r.normalizedName);
    const summary = await linkProfiles(
      prisma,
      names.filter((n) => n != null),
      { dryRun }
    );
    console.log(dryRun ? "Dry run, nothing written. This would give:" : "Profiles linked:");
    console.log(formatSummary(summary));
  } finally {
    await prisma.$disconnect();
  }
}

// Only run when executed directly (not when imported by ingest or tests)
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
