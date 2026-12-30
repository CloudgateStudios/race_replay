import type { AthleteStatus } from "@/generated/prisma/client";

export const COMPARE_API_PATH = "/api/compare";

export interface CompareQuery {
  slug: string;
  year: number;
  a: string;
  b: string;
  q: string;
  gender: string;
  division: string;
}

export interface CompareAthlete {
  bib: string;
  name: string;
  division: string;
  country: string;
  status: AthleteStatus;
  finishTime: string | null;
  overallRank: number | null;
  segments: { name: string; timeSeconds: number | null; net: number | null }[];
}

export type PickerAthlete = Pick<
  CompareAthlete,
  "bib" | "name" | "division" | "finishTime" | "overallRank"
>;

export interface CompareResponse {
  athleteA: CompareAthlete | null;
  athleteB: CompareAthlete | null;
  /** Athletes to choose from. Empty once both slots are filled. */
  choices: PickerAthlete[];
}

/** The most athletes the picker lists at once. */
export const PICKER_LIMIT = 100;

const MAX_LENGTH = 200;

/** Checks a request body, returning null if any field is missing or malformed. */
export function parseCompareQuery(body: unknown): CompareQuery | null {
  if (typeof body !== "object" || body === null) return null;
  const { slug, year, a, b, q, gender, division } = body as Record<string, unknown>;
  const isText = (v: unknown): v is string => typeof v === "string" && v.length <= MAX_LENGTH;
  if (!isText(slug) || slug === "") return null;
  if (typeof year !== "number" || !Number.isInteger(year) || year < 1900 || year > 2200) {
    return null;
  }
  if (!isText(a) || !isText(b) || !isText(q) || !isText(gender) || !isText(division)) return null;
  return { slug, year, a, b, q: q.trim(), gender, division };
}

/**
 * The two slots after choosing `bib` in the picker. An athlete who is already
 * selected changes nothing; otherwise fill A first, then B (replacing B when
 * both are set).
 */
export function selectBib(a: string, b: string, bib: string): { a: string; b: string } {
  if (bib === a || bib === b) return { a, b };
  return a ? { a, b: bib } : { a: bib, b };
}

/** Address of the comparison page with the given slots filled. */
export function compareUrl(slug: string, year: number, a: string, b: string): string {
  const params = new URLSearchParams();
  if (a) params.set("a", a);
  if (b) params.set("b", b);
  const query = params.toString();
  return `/events/${slug}/${year}/compare${query ? `?${query}` : ""}`;
}

// Whether the visitor has pressed a compare button since the page loaded.
// Lives in memory, so opening a comparison URL directly always starts false.
let opened = false;
export const markCompareOpened = () => {
  opened = true;
};
export const wasCompareOpened = () => opened;
