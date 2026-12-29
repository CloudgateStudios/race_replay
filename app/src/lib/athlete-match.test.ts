import { describe, expect, it } from "vitest";
import {
  compareAges,
  isMatchableName,
  parseAgeGroup,
  pickSameAthlete,
  type MatchableResult,
} from "./athlete-match";

function result(
  year: number,
  division: string,
  rest: Partial<Omit<MatchableResult, "event">> = {}
): MatchableResult {
  return { gender: "Male", country: "US", division, event: { year }, ...rest };
}

describe("isMatchableName", () => {
  it("rejects missing and anonymous names", () => {
    expect(isMatchableName("sam lee")).toBe(true);
    expect(isMatchableName(null)).toBe(false);
    expect(isMatchableName("")).toBe(false);
    expect(isMatchableName("anonymous")).toBe(false);
  });
});

describe("parseAgeGroup", () => {
  it("reads the formats used by each data source", () => {
    expect(parseAgeGroup("M35-39")).toEqual({ min: 35, max: 39 });
    expect(parseAgeGroup("Female 25-29")).toEqual({ min: 25, max: 29 });
    expect(parseAgeGroup("Male 80-up")).toEqual({ min: 80, max: 110 });
    expect(parseAgeGroup("Male Under 12")).toEqual({ min: 0, max: 11 });
  });

  it("returns null for divisions without an age group", () => {
    for (const division of ["MPRO", "ODiv", "Relay", "PC/ID", ""]) {
      expect(parseAgeGroup(division)).toBeNull();
    }
  });
});

describe("compareAges", () => {
  it("accepts ageing into the next group", () => {
    expect(compareAges(result(2022, "M35-39"), result(2025, "M40-44"))).toBe("fits");
  });

  it("allows a year of slack and no more", () => {
    // Born 1988-1992, compared with 1983-1987 and then 1982-1986.
    expect(compareAges(result(2022, "M30-34"), result(2022, "M35-39"))).toBe("fits");
    expect(compareAges(result(2022, "M30-34"), result(2021, "M35-39"))).toBe("conflicts");
  });

  it("rejects groups decades apart", () => {
    expect(compareAges(result(2023, "M30-34"), result(2024, "M60-64"))).toBe("conflicts");
  });
});

describe("pickSameAthlete", () => {
  const athlete = result(2024, "M35-39");

  it("keeps years listed under another or a blank country", () => {
    const others = [
      result(2023, "M35-39", { country: "GR" }),
      result(2025, "M35-39", { country: "" }),
    ];
    expect(pickSameAthlete(athlete, others)).toEqual(others);
  });

  it("only separates genders when both are known", () => {
    const unknown = result(2023, "M35-39", { gender: "Unknown" });
    const female = result(2025, "M35-39", { gender: "Female" });
    expect(pickSameAthlete(athlete, [unknown, female])).toEqual([unknown]);
  });

  it("drops a namesake of a different age", () => {
    const same = result(2023, "M35-39");
    expect(pickSameAthlete(athlete, [same, result(2025, "M60-64")])).toEqual([same]);
  });

  it("links results without an age group only when nobody else has the name", () => {
    const pro = result(2023, "MPRO");
    expect(pickSameAthlete(athlete, [pro])).toEqual([pro]);
    expect(pickSameAthlete(athlete, [pro, result(2022, "M60-64")])).toEqual([]);
  });

  it("uses country to choose between two matches in one year", () => {
    const us = result(2023, "M35-39");
    const canada = result(2023, "M35-39", { country: "CA" });
    expect(pickSameAthlete(athlete, [us, canada])).toEqual([us]);
    expect(pickSameAthlete(athlete, [us, { ...us }])).toEqual([]);
  });

  it("links nothing when someone in the same event fits equally well", () => {
    const others = [result(2024, "M35-39"), result(2023, "M35-39")];
    expect(pickSameAthlete(athlete, others)).toEqual([]);
  });
});
