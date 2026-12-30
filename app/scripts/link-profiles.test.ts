import { describe, expect, it } from "vitest";
import { planProfiles, type ExistingProfile, type LinkableResult } from "./link-profiles";

function result(id: number, year: number, rest: Partial<LinkableResult> = {}): LinkableResult {
  return {
    id,
    name: "Sam Lee",
    normalizedName: "sam lee",
    gender: "Male",
    division: "M35-39",
    country: "US",
    profileId: null,
    event: { id, year, date: new Date(`${year}-06-01`) },
    ...rest,
  };
}

const profile: ExistingProfile = {
  id: 7,
  normalizedName: "sam lee",
  displayName: "Sam Lee",
  gender: "Male",
  country: "US",
};

const older = { division: "M60-64" };

describe("planProfiles", () => {
  it("creates one profile per person, described by their latest result", () => {
    const plan = planProfiles(
      [
        result(1, 2025, { name: "Sám Lee", country: "", gender: "Unknown" }),
        result(2, 2024, { country: "GR" }),
        result(3, 2024, older),
      ],
      []
    );
    expect(plan.create).toEqual([
      {
        details: { ...profile, id: undefined, displayName: "Sám Lee", country: "GR" },
        resultIds: [1, 2],
      },
      { details: { ...profile, id: undefined }, resultIds: [3] },
    ]);
    expect(plan).toMatchObject({ people: 2, peopleWithSeveralResults: 1, linkedResults: 3 });
  });

  it("changes nothing when run again", () => {
    const plan = planProfiles(
      [result(1, 2024, { profileId: 7 }), result(2, 2025, { profileId: 7 })],
      [profile]
    );
    expect(plan).toMatchObject({ create: [], update: [], removeIds: [], relink: [] });
  });

  it("adds a new result to the existing profile", () => {
    const plan = planProfiles([result(1, 2024, { profileId: 7 }), result(2, 2025)], [profile]);
    expect(plan).toMatchObject({ create: [], relink: [{ id: 2, profileId: 7 }] });
  });

  it("keeps the profile with most results when two merge, and removes the other", () => {
    const plan = planProfiles(
      [
        result(1, 2023, { profileId: 5 }),
        result(2, 2024, { profileId: 7 }),
        result(3, 2025, { profileId: 7 }),
      ],
      [{ ...profile, id: 5 }, profile]
    );
    expect(plan).toMatchObject({ create: [], removeIds: [5], relink: [{ id: 1, profileId: 7 }] });
  });

  it("gives a profile to only one person when it splits", () => {
    const plan = planProfiles(
      [
        result(1, 2024, { ...older, profileId: 7 }),
        result(2, 2024, { profileId: 7 }),
        result(3, 2025, { profileId: 7 }),
      ],
      [profile]
    );
    expect(plan.create.map((c) => c.resultIds)).toEqual([[1]]);
    expect(plan).toMatchObject({ relink: [], removeIds: [] });
  });

  it("doesn't carry a profile over to a corrected name", () => {
    const plan = planProfiles(
      [
        result(1, 2024, { profileId: 7 }),
        result(2, 2025, { profileId: 7, name: "Pat Lee", normalizedName: "pat lee" }),
      ],
      [profile]
    );
    expect(plan.create.map((c) => c.resultIds)).toEqual([[2]]);
    expect(plan.removeIds).toEqual([]);
  });

  it("unlinks results that no longer belong to anyone and removes the empty profile", () => {
    const plan = planProfiles([result(1, 2024, { division: "Relay", profileId: 7 })], [profile]);
    expect(plan).toMatchObject({ relink: [{ id: 1, profileId: null }], removeIds: [7] });
  });

  it("never creates profiles for anonymous results", () => {
    const anonymous = { name: "Anonymous", normalizedName: "anonymous" };
    expect(planProfiles([result(1, 2024, anonymous)], [])).toMatchObject({ create: [], people: 0 });
  });
});
