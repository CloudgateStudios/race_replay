"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

interface SegmentCount {
  segmentId: number;
  name: string;
  isFinish: boolean;
  count: number;
}

interface Props {
  startedCount: number;
  finisherCount: number;
  segmentCounts: SegmentCount[];
}

export function EventFunnel({ startedCount, finisherCount, segmentCounts }: Props) {
  const [expanded, setExpanded] = useState(false);

  const pctOf = (n: number) => (startedCount > 0 ? ((n / startedCount) * 100).toFixed(1) : "0.0");

  const finishPct = pctOf(finisherCount);

  // Build the full ordered row list for the bar chart
  const rows = [
    { key: "started", label: "Started", count: startedCount, isFinish: false },
    ...segmentCounts
      .filter((seg) => !seg.isFinish)
      .map((seg) => ({
        key: String(seg.segmentId),
        label: seg.name,
        count: seg.count,
        isFinish: false,
      })),
    { key: "finished", label: "Finished", count: finisherCount, isFinish: true },
  ];

  // Find the segment with the largest genuine drop (previous count must be higher)
  let maxDropIdx = -1;
  let maxDrop = 0;
  for (let i = 1; i < rows.length; i++) {
    const drop = rows[i - 1].count - rows[i].count;
    if (drop > 0 && drop > maxDrop) {
      maxDrop = drop;
      maxDropIdx = i;
    }
  }

  return (
    <div className="mb-6">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
          Participation
        </p>
        {/* Kept out of the chart so every bar has the same full width. */}
        {rows.length > 2 && (
          <button
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="text-muted-foreground hover:text-foreground hidden items-center gap-1 text-xs transition-colors sm:flex"
          >
            {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            {expanded ? "Hide legs" : "Show legs"}
          </button>
        )}
      </div>

      {/* ── Mobile: summary pill, expandable ── */}
      <div className="sm:hidden">
        <button
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="bg-muted/40 flex w-full items-center justify-between rounded-lg border px-4 py-3 text-left"
        >
          <span className="text-sm">
            <span className="font-semibold tabular-nums">{startedCount.toLocaleString()}</span>
            <span className="text-muted-foreground"> started · </span>
            <span className="text-primary-text font-semibold tabular-nums">
              {finisherCount.toLocaleString()}
            </span>
            <span className="text-muted-foreground"> finished ({finishPct}%)</span>
          </span>
          {expanded ? (
            <ChevronUp className="text-muted-foreground ml-2 h-4 w-4 shrink-0" />
          ) : (
            <ChevronDown className="text-muted-foreground ml-2 h-4 w-4 shrink-0" />
          )}
        </button>

        {expanded && (
          <div className="bg-muted/40 mt-1 rounded-lg border px-4 py-3">
            <div className="divide-border divide-y">
              {rows.map((row, i) => {
                const pct = pctOf(row.count);
                const isBigDrop = i === maxDropIdx;
                return (
                  <div key={row.key} className="flex items-center justify-between py-2">
                    <span
                      className={`text-sm ${isBigDrop ? "text-primary-text font-medium" : "text-muted-foreground"}`}
                    >
                      {row.label}
                      {isBigDrop && <span className="ml-1 text-xs">↓ biggest drop</span>}
                    </span>
                    <span
                      className={`text-sm font-semibold tabular-nums ${row.isFinish ? "text-primary-text" : ""}`}
                    >
                      {row.count.toLocaleString()}{" "}
                      <span className="text-muted-foreground font-normal">{pct}%</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ── Desktop: collapsible bar chart ── */}
      <div className="bg-muted/40 hidden rounded-lg border px-6 py-4 sm:block">
        <div className="space-y-2">
          {rows
            .filter((row, i) => expanded || i === 0 || row.isFinish)
            .map((row) => {
              const originalIdx = rows.findIndex((r) => r.key === row.key);
              const pct = pctOf(row.count);
              const barPct = startedCount > 0 ? (row.count / startedCount) * 100 : 0;
              const isBigDrop = originalIdx === maxDropIdx;
              const drop = originalIdx > 0 ? rows[originalIdx - 1].count - row.count : 0;

              return (
                <div key={row.key} className="flex items-center gap-3">
                  {/* Label */}
                  <span
                    className={`w-20 shrink-0 text-right text-sm ${
                      isBigDrop || row.isFinish
                        ? "text-primary-text font-medium"
                        : "text-muted-foreground"
                    }`}
                  >
                    {row.label}
                  </span>

                  {/* Bar */}
                  <div className="h-6 flex-1 overflow-hidden rounded-sm bg-transparent">
                    <div
                      className={`h-full rounded-sm transition-all ${
                        isBigDrop
                          ? "bg-orange-400/70"
                          : row.isFinish
                            ? "bg-primary/70"
                            : "bg-primary/30"
                      }`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>

                  {/* Count + pct */}
                  <div className="w-32 shrink-0 text-sm tabular-nums">
                    <span
                      className={`font-semibold ${
                        isBigDrop || row.isFinish ? "text-primary-text" : ""
                      }`}
                    >
                      {row.count.toLocaleString()}
                    </span>
                    <span className="text-muted-foreground ml-1">{pct}%</span>
                    {isBigDrop && drop > 0 && (
                      <span className="text-primary-text ml-2 text-xs">
                        −{drop.toLocaleString()}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
