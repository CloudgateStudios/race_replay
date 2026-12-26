export interface ShareDetails {
  athleteName: string;
  raceName: string;
  year: number;
  /** Total passes made, not the net. */
  passes: number;
  finishTime: string | null;
  isTriathlon: boolean;
}

/**
 * Text shared alongside an athlete's link. Written in the third person because
 * whoever shares the page isn't always the athlete.
 */
export function buildShareText({
  athleteName,
  raceName,
  year,
  passes,
  finishTime,
  isTriathlon,
}: ShareDetails): string {
  const passed =
    passes > 0 ? ` made ${passes.toLocaleString("en-US")} pass${passes === 1 ? "" : "es"}` : "";
  const finished = finishTime ? ` finished in ${finishTime}` : "";
  const did = [passed, finished].filter(Boolean).join(" and") || " raced";
  return `${athleteName}${did} at ${raceName} ${year} ${isTriathlon ? "🏊🚴🏃" : "🏃"} #RaceReplay`;
}
