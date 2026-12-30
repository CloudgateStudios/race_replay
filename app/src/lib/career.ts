import { overallNet } from "@/lib/formatting";

interface CareerResult {
  status: string;
  segments: { net: number | null }[];
  event: { year: number };
}

/** Reads a profile ID from a URL, or null if it can't be one. */
export function parseProfileId(value: string): number | null {
  // Nine digits always fit in a Postgres integer.
  return /^[1-9]\d{0,8}$/.test(value) ? Number(value) : null;
}

/** Totals across all of an athlete's results. */
export function careerStats(results: CareerResult[]) {
  const nets = results
    .map((r) => overallNet(r.status, r.segments))
    .filter((net): net is number => net != null);
  return {
    races: results.length,
    finishes: results.filter((r) => r.status === "FIN").length,
    years: [...new Set(results.map((r) => r.event.year))],
    // Null rather than zero when no result has passing data.
    net: nets.length > 0 ? nets.reduce((sum, net) => sum + net, 0) : null,
  };
}
