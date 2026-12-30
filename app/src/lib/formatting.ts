/**
 * Shared formatting utilities used across event results and athlete detail pages.
 */

/**
 * Formats a duration in seconds as a human-readable time string.
 *
 * - Returns "—" for null input.
 * - Returns "m:ss" for durations under one hour.
 * - Returns "h:mm:ss" for durations of one hour or more.
 *
 * @example
 * formatSeconds(null)   // "—"
 * formatSeconds(0)      // "0:00"
 * formatSeconds(75)     // "1:15"
 * formatSeconds(3661)   // "1:01:01"
 */
export function formatSeconds(seconds: number | null): string {
  if (seconds == null) return "—";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Returns a Tailwind text color class based on the sign of a net passing value.
 *
 * - Positive → green (gained positions)
 * - Negative → red (lost positions)
 * - Zero or null → empty string (no color applied)
 */
export function netColor(net: number | null): string {
  if (net == null || net === 0) return "";
  return net > 0 ? "text-gain" : "text-loss";
}

/**
 * Formats a net passing value for display.
 *
 * - Returns "—" for null.
 * - Prefixes positive values with "+" (e.g. "+12").
 * - Separates thousands (e.g. "-4,108").
 */
export function netLabel(net: number | null): string {
  if (net == null) return "—";
  const label = net.toLocaleString("en-US");
  return net > 0 ? `+${label}` : label;
}

/**
 * Formats a race date, e.g. "August 3, 2025" or, with month "short",
 * "Aug 3, 2025". Dates are stored without a time, so they are read as UTC to
 * avoid showing the previous day in western time zones.
 */
export function formatDate(date: Date, month: "long" | "short" = "long"): string {
  return date.toLocaleDateString("en-US", {
    month,
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** The parts of a leg result needed to work out its passing numbers. */
export interface LegPasses {
  timeSeconds: number | null;
  gained: number | null;
  lost: number | null;
  net: number | null;
}

/**
 * Blanks the passing numbers for legs that have none. The pipeline follows an
 * athlete until their first missing split and writes 0 passed / 0 lost for that
 * leg and every later one, which would otherwise read as a real zero. Legs must
 * be in course order.
 */
export function clearMissingPasses<T extends LegPasses>(legs: T[]): T[] {
  const firstGap = legs.findIndex((leg) => leg.timeSeconds == null);
  if (firstGap === -1) return legs;
  return legs.map((leg, i) =>
    i < firstGap || leg.gained || leg.lost ? leg : { ...leg, gained: null, lost: null, net: null }
  );
}

/**
 * Net passes for the whole race. Null without any passing data, and for athletes
 * who didn't finish: their total only covers part of the course, so it isn't
 * comparable with a finisher's.
 */
export function overallNet(status: string, segments: { net: number | null }[]): number | null {
  return status === "FIN" && segments.some((s) => s.net != null) ? sumNet(segments) : null;
}

/** Formats a count of passes with a sign, leaving zero unsigned. */
export function passCount(count: number | null, sign: "+" | "-"): string {
  if (count == null) return "—";
  return count === 0 ? "0" : `${sign}${count}`;
}

/** Parses "h:mm:ss" or "m:ss" into seconds, or null if it isn't a time. */
export function parseTime(time: string | null): number | null {
  if (!time || !/^\d+(:\d{1,2}){1,2}(\.\d+)?$/.test(time)) return null;
  return time.split(":").reduce((total, part) => total * 60 + Number(part), 0);
}

const STATUS_LABELS: Record<string, string> = {
  DNF: "Did not finish",
  DNS: "Did not start",
  DSQ: "Disqualified",
};

/** Spells out a non-finisher's status, or null for finishers. */
export function statusLabel(status: string): string | null {
  return STATUS_LABELS[status] ?? null;
}

/** Lists years newest first, shortening an unbroken run to "2022–2026". */
export function yearsLabel(years: number[]): string {
  const sorted = [...years].sort((a, b) => b - a);
  const newest = sorted[0];
  const oldest = sorted[sorted.length - 1];
  const unbroken = new Set(sorted).size === newest - oldest + 1;
  return sorted.length > 2 && unbroken ? `${oldest}–${newest}` : sorted.join(", ");
}

/** Adds up net passes across legs, counting legs without data as zero. */
export function sumNet(segments: { net: number | null }[]): number {
  return segments.reduce((sum, s) => sum + (s.net ?? 0), 0);
}

/** Formats a finishing position as "#1,234", or null without one. */
export function rankLabel(rank: number | null): string | null {
  return rank == null ? null : `#${rank.toLocaleString()}`;
}
