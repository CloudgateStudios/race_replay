import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Gender } from "@/generated/prisma/client";
import { getEventSummary, type EventWithSegments } from "@/lib/events";
import { prisma } from "@/lib/prisma";
import { PickerRow } from "./picker-row";
import { rankLabel } from "@/lib/formatting";
import { EventFilters } from "../filters";

/** Filterable athlete list for choosing the two bibs to compare. */
export async function AthletePicker({
  slug,
  year,
  event,
  bibA,
  bibB,
  athleteAName,
  athleteBName,
  q,
  gender,
  division,
}: {
  slug: string;
  year: number;
  event: EventWithSegments;
  bibA?: string;
  bibB?: string;
  athleteAName?: string;
  athleteBName?: string;
  q: string;
  gender: Gender | null;
  division: string;
}) {
  const [athletes, { genders, divisions }] = await Promise.all([
    prisma.athlete.findMany({
      where: {
        eventId: event.id,
        status: "FIN",
        ...(q && {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { bib: { contains: q, mode: "insensitive" } },
          ],
        }),
        ...(gender !== null && { gender }),
        ...(division && { division }),
      },
      orderBy: { overallRank: "asc" },
      take: 100,
      select: { bib: true, name: true, division: true, overallRank: true, finishTime: true },
    }),
    getEventSummary(event),
  ]);

  return (
    <div className="space-y-6">
      {/* Status chips */}
      <div className="flex flex-wrap gap-3">
        <SlotChip label="Athlete A" bib={bibA} name={athleteAName} color="blue" />
        <SlotChip label="Athlete B" bib={bibB} name={athleteBName} color="orange" />
      </div>

      {/* Filters — reuses the same EventFilters component as the results page */}
      <EventFilters genders={genders} divisions={divisions} />

      {/* Instructions */}
      <p className="text-muted-foreground text-sm">
        {!bibA && !bibB
          ? "Select two athletes to compare. Click a row to set Athlete A, then click another for Athlete B."
          : !bibB
            ? "Now select Athlete B."
            : "Now select Athlete A."}{" "}
        <span className="tabular-nums">
          {athletes.length === 100
            ? "Showing first 100 results — use filters to narrow down."
            : `${athletes.length} athlete${athletes.length !== 1 ? "s" : ""} shown.`}
        </span>
      </p>

      {/* Athlete list */}
      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">Rank</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Bib</TableHead>
              <TableHead>Division</TableHead>
              <TableHead>Finish Time</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {athletes.map((a) => {
              const isA = a.bib === bibA;
              const isB = a.bib === bibB;
              // Build the href for clicking this row: an already-selected
              // athlete keeps both slots; otherwise fill the empty A slot
              // first, then B (replacing B when both are already set).
              let nextA = bibA;
              let nextB = bibB;
              if (!isA && !isB) {
                if (!bibA) nextA = a.bib;
                else nextB = a.bib;
              }
              const nextParams = new URLSearchParams();
              if (nextA) nextParams.set("a", nextA);
              if (nextB) nextParams.set("b", nextB);
              const href = `/events/${slug}/${year}/compare?${nextParams.toString()}`;

              const cells = (
                <>
                  <TableCell className="text-muted-foreground tabular-nums">
                    {rankLabel(a.overallRank) ?? "—"}
                  </TableCell>
                  <TableCell className="font-medium">
                    <Link href={href} className="hover:text-primary-text block transition-colors">
                      {a.name}
                      {isA && <span className="text-side-a ml-2 text-xs font-bold">A</span>}
                      {isB && <span className="text-side-b ml-2 text-xs font-bold">B</span>}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{a.bib}</TableCell>
                  <TableCell>
                    {a.division && <Badge variant="secondary">{a.division}</Badge>}
                  </TableCell>
                  <TableCell className="font-mono tabular-nums">{a.finishTime ?? "—"}</TableCell>
                  <TableCell>
                    {!isA && !isB && (
                      <Link
                        href={href}
                        className="text-muted-foreground hover:text-foreground text-xs transition-colors"
                      >
                        {!bibA ? "Set as A →" : !bibB ? "Set as B →" : "Swap B →"}
                      </Link>
                    )}
                  </TableCell>
                </>
              );

              return isA || isB ? (
                <TableRow key={a.bib} className={isA ? "bg-blue-500/10" : "bg-orange-500/10"}>
                  {cells}
                </TableRow>
              ) : (
                <PickerRow key={a.bib} href={href}>
                  {cells}
                </PickerRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function SlotChip({
  label,
  bib,
  name,
  color,
}: {
  label: string;
  bib?: string;
  name?: string;
  color: "blue" | "orange";
}) {
  const colorClass =
    color === "blue"
      ? "border-blue-500/50 bg-blue-500/10 text-side-a"
      : "border-orange-500/50 bg-orange-500/10 text-side-b";
  return (
    <div className={`rounded-lg border px-4 py-2 text-sm font-medium ${colorClass}`}>
      <span className="font-bold">{label}:</span>{" "}
      {bib ? `${name ?? "Unknown"} (Bib ${bib})` : <span className="opacity-50">not selected</span>}
    </div>
  );
}
