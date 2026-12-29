import type { Gender } from "@/generated/prisma/client";

interface AthleteIdentity {
  normalizedName: string | null;
  gender: Gender;
  country: string;
}

/**
 * Prisma filter for other results by the same athlete, or null when there is no
 * name to match on. Names alone aren't unique, so gender must match too, and
 * country must match when both rows have one: some data sources leave it blank.
 */
export function sameAthleteWhere({ normalizedName, gender, country }: AthleteIdentity) {
  if (!normalizedName) return null;
  return {
    normalizedName,
    gender,
    ...(country && { country: { in: [country, ""] } }),
  };
}
