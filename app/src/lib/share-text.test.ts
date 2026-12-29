import { describe, expect, it } from "vitest";
import { buildShareText } from "./share-text";

const base = {
  athleteName: "Sam Lee",
  raceName: "Lake Tri",
  year: 2026,
  passes: 242,
  finishTime: "9:22:35",
  isTriathlon: true,
};

describe("buildShareText", () => {
  it("shares the passes made and the finish time", () => {
    expect(buildShareText(base)).toBe(
      "Sam Lee made 242 passes and finished in 9:22:35 at Lake Tri 2026 🏊🚴🏃 #RaceReplay"
    );
  });

  it("only uses the running emoji for road races", () => {
    expect(buildShareText({ ...base, isTriathlon: false })).toContain("2026 🏃 #");
  });

  it("handles one pass, no passes and no finish time", () => {
    expect(buildShareText({ ...base, passes: 1, finishTime: null })).toContain("made 1 pass at");
    expect(buildShareText({ ...base, passes: 0 })).toContain("Sam Lee finished in 9:22:35 at");
    expect(buildShareText({ ...base, passes: 0, finishTime: null })).toContain("Sam Lee raced at");
  });
});
