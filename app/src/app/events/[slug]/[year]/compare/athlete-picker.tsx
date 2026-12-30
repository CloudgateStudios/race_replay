"use client";

import { useRouter } from "next/navigation";
import { CompareButton } from "@/components/compare-button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { compareUrl, PICKER_LIMIT, selectBib, type PickerAthlete } from "@/lib/compare";
import { rankLabel } from "@/lib/formatting";
import { EventFilters } from "../filters";

interface Props {
  slug: string;
  year: number;
  bibA: string;
  bibB: string;
  athleteAName?: string;
  athleteBName?: string;
  athletes: PickerAthlete[];
  genders: string[];
  divisions: string[];
}

/** Filterable athlete list for choosing the two bibs to compare. */
export function AthletePicker({
  slug,
  year,
  bibA,
  bibB,
  athleteAName,
  athleteBName,
  athletes,
  genders,
  divisions,
}: Props) {
  const router = useRouter();

  return (
    <div className="space-y-6">
      {/* Status chips */}
      <div className="flex flex-wrap gap-3">
        <SlotChip label="Athlete A" bib={bibA} name={athleteAName} color="blue" />
        <SlotChip label="Athlete B" bib={bibB} name={athleteBName} color="orange" />
      </div>

      {/* Filters — reuses the same EventFilters component as the results page.
          Choosing an athlete clears them, so the key resets the search box. */}
      <EventFilters key={`${bibA}|${bibB}`} genders={genders} divisions={divisions} />

      {/* Instructions */}
      <p className="text-muted-foreground text-sm">
        {!bibA && !bibB
          ? "Select two athletes to compare. Click a row to set Athlete A, then click another for Athlete B."
          : !bibB
            ? "Now select Athlete B."
            : "Now select Athlete A."}{" "}
        <span className="tabular-nums">
          {athletes.length === PICKER_LIMIT
            ? `Showing first ${PICKER_LIMIT} results — use filters to narrow down.`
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
              const next = selectBib(bibA, bibB, a.bib);

              const cells = (
                <>
                  <TableCell className="text-muted-foreground tabular-nums">
                    {rankLabel(a.overallRank) ?? "—"}
                  </TableCell>
                  <TableCell className="font-medium">
                    <CompareButton
                      slug={slug}
                      year={year}
                      {...next}
                      className="hover:text-primary-text block w-full text-left transition-colors"
                    >
                      {a.name}
                      {isA && <span className="text-side-a ml-2 text-xs font-bold">A</span>}
                      {isB && <span className="text-side-b ml-2 text-xs font-bold">B</span>}
                    </CompareButton>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{a.bib}</TableCell>
                  <TableCell>
                    {a.division && <Badge variant="secondary">{a.division}</Badge>}
                  </TableCell>
                  <TableCell className="font-mono tabular-nums">{a.finishTime ?? "—"}</TableCell>
                  <TableCell>
                    {!isA && !isB && (
                      <CompareButton
                        slug={slug}
                        year={year}
                        {...next}
                        className="text-muted-foreground hover:text-foreground text-xs transition-colors"
                      >
                        {!bibA ? "Set as A →" : !bibB ? "Set as B →" : "Swap B →"}
                      </CompareButton>
                    )}
                  </TableCell>
                </>
              );

              return isA || isB ? (
                <TableRow key={a.bib} className={isA ? "bg-blue-500/10" : "bg-orange-500/10"}>
                  {cells}
                </TableRow>
              ) : (
                <TableRow
                  key={a.bib}
                  className="hover:bg-muted/50 cursor-pointer"
                  // The buttons inside are the way in for keyboards and screen
                  // readers; this makes the rest of the row clickable too.
                  onClick={(e) => {
                    if ((e.target as HTMLElement).closest("button")) return;
                    router.push(compareUrl(slug, year, next.a, next.b));
                  }}
                >
                  {cells}
                </TableRow>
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
