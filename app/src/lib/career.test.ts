import { describe, expect, it } from "vitest";
import { careerStats, parseProfileId } from "./career";

const result = (year: number, status: string, ...nets: (number | null)[]) => ({
  status,
  segments: nets.map((net) => ({ net })),
  event: { year },
});

describe("parseProfileId", () => {
  it("accepts whole positive numbers only", () => {
    expect(parseProfileId("42")).toBe(42);
    for (const value of ["", "0", "-1", "1.5", "12abc", "1e3", "99999999999"]) {
      expect(parseProfileId(value)).toBeNull();
    }
  });
});

describe("careerStats", () => {
  it("totals races, finishes, years and net passes", () => {
    const stats = careerStats([
      result(2025, "FIN", 10, -4),
      result(2025, "FIN", 5),
      result(2024, "DNF", 100),
    ]);
    expect(stats).toEqual({ races: 3, finishes: 2, years: [2025, 2024], net: 11 });
  });

  it("has no net passes without a finish that has passing data", () => {
    expect(careerStats([result(2024, "DNF", 5), result(2025, "FIN", null)]).net).toBeNull();
  });
});
