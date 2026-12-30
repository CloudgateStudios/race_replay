import { checkBotId } from "botid/server";
import { NextResponse } from "next/server";
import { Gender } from "@/generated/prisma/client";
import {
  parseCompareQuery,
  PICKER_LIMIT,
  type CompareAthlete,
  type CompareResponse,
} from "@/lib/compare";
import { getAthlete, getEvent, type AthleteWithSegments } from "@/lib/events";
import { prisma } from "@/lib/prisma";

function toCompareAthlete(athlete: AthleteWithSegments): CompareAthlete {
  const { bib, name, division, country, status, finishTime, overallRank } = athlete;
  return {
    bib,
    name,
    division,
    country,
    status,
    finishTime,
    overallRank,
    segments: athlete.segments.map((s) => ({
      name: s.segment.name,
      timeSeconds: s.timeSeconds,
      net: s.net,
    })),
  };
}

async function isBot(): Promise<boolean> {
  try {
    return (await checkBotId()).isBot;
  } catch (err) {
    // The check itself failed, for example outside Vercel. Bots mostly stop at
    // the button on the page, so don't lock real visitors out as well.
    console.error("BotID check failed:", err);
    return false;
  }
}

export async function POST(req: Request) {
  if (await isBot()) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  const query = parseCompareQuery(await req.json().catch(() => null));
  if (!query) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const { slug, year, a, b, q, division } = query;
  const gender = Object.values(Gender).find((g) => g === query.gender);

  const event = await getEvent(slug, year);
  if (!event) return NextResponse.json({ error: "Event not found." }, { status: 404 });

  const [athleteA, athleteB] = await Promise.all([
    a ? getAthlete(event.id, a) : null,
    b ? getAthlete(event.id, b) : null,
  ]);

  const choices =
    athleteA && athleteB
      ? []
      : await prisma.athlete.findMany({
          where: {
            eventId: event.id,
            status: "FIN",
            ...(q && {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { bib: { contains: q, mode: "insensitive" } },
              ],
            }),
            ...(gender && { gender }),
            ...(division && { division }),
          },
          orderBy: { overallRank: "asc" },
          take: PICKER_LIMIT,
          select: { bib: true, name: true, division: true, overallRank: true, finishTime: true },
        });

  const response: CompareResponse = {
    athleteA: athleteA && toCompareAthlete(athleteA),
    athleteB: athleteB && toCompareAthlete(athleteB),
    choices,
  };
  return NextResponse.json(response);
}
