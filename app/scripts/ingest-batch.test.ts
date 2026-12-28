import { describe, expect, it } from "vitest";
import { chunk, dedupeByBib, type AthleteEntry } from "./ingest-batch";

const entry = (bib: string, name: string) =>
  ({ athlete: { bib, name }, segments: [] }) as unknown as AthleteEntry;

describe("dedupeByBib", () => {
  it("keeps the last row for a repeated bib", () => {
    const result = dedupeByBib([entry("1", "Old"), entry("2", "Bo"), entry("1", "New")]);
    expect(result.map((e) => [e.athlete.bib, e.athlete.name])).toEqual([
      ["1", "New"],
      ["2", "Bo"],
    ]);
  });
});

describe("chunk", () => {
  it("splits items into batches, with a smaller last batch", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it("returns no batches for no items", () => {
    expect(chunk([], 2)).toEqual([]);
  });
});
