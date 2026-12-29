import { describe, expect, it } from "vitest";
import { sameAthleteWhere } from "./athlete-match";

const base = { normalizedName: "sam lee", gender: "Female", country: "US" } as const;

describe("sameAthleteWhere", () => {
  it("matches on name, gender and country, allowing rows with a blank country", () => {
    expect(sameAthleteWhere(base)).toEqual({
      normalizedName: "sam lee",
      gender: "Female",
      country: { in: ["US", ""] },
    });
  });

  it("ignores country when the athlete has none", () => {
    expect(sameAthleteWhere({ ...base, country: "" })).toEqual({
      normalizedName: "sam lee",
      gender: "Female",
    });
  });

  it("matches nothing without a name", () => {
    expect(sameAthleteWhere({ ...base, normalizedName: null })).toBeNull();
    expect(sameAthleteWhere({ ...base, normalizedName: "" })).toBeNull();
  });
});
