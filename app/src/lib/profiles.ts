import { cache } from "react";
import { parseProfileId } from "@/lib/career";
import { prisma } from "@/lib/prisma";

/**
 * Looks up a profile by the ID in its URL, with results newest first. Returns
 * null when it doesn't exist. Cached so a page and its metadata share a query.
 */
export const getProfile = cache(async (idParam: string) => {
  const id = parseProfileId(idParam);
  if (id == null) return null;
  const profile = await prisma.athleteProfile.findUnique({
    where: { id },
    include: {
      appearances: {
        select: {
          id: true,
          bib: true,
          division: true,
          status: true,
          finishTime: true,
          overallRank: true,
          segments: { select: { net: true } },
          event: {
            select: { year: true, date: true, race: { select: { name: true, slug: true } } },
          },
        },
        orderBy: { event: { date: "desc" } },
      },
    },
  });
  return profile && profile.appearances.length > 0 ? profile : null;
});
