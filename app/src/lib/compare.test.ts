import { describe, expect, it } from "vitest";
import { compareUrl, parseCompareQuery, selectBib } from "./compare";

const valid = { slug: "im-test", year: 2026, a: "1", b: "", q: " ann ", gender: "", division: "" };

describe("parseCompareQuery", () => {
  it("accepts a complete query and trims the search", () => {
    expect(parseCompareQuery(valid)).toEqual({ ...valid, q: "ann" });
  });

  it.each([
    ["not an object", "x"],
    ["null", null],
    ["a missing field", { ...valid, b: undefined }],
    ["an empty slug", { ...valid, slug: "" }],
    ["a non-string bib", { ...valid, a: { not: "1" } }],
    ["a year as text", { ...valid, year: "2026" }],
    ["a fractional year", { ...valid, year: 2026.5 }],
    ["an oversized search", { ...valid, q: "x".repeat(201) }],
  ])("rejects %s", (_, body) => {
    expect(parseCompareQuery(body)).toBeNull();
  });
});

describe("selectBib", () => {
  it("fills A, then B, then replaces B", () => {
    expect(selectBib("", "", "1")).toEqual({ a: "1", b: "" });
    expect(selectBib("1", "", "2")).toEqual({ a: "1", b: "2" });
    expect(selectBib("1", "2", "3")).toEqual({ a: "1", b: "3" });
  });

  it("fills an empty A while keeping B", () => {
    expect(selectBib("", "2", "1")).toEqual({ a: "1", b: "2" });
  });

  it("ignores an athlete who is already selected", () => {
    expect(selectBib("1", "", "1")).toEqual({ a: "1", b: "" });
    expect(selectBib("", "2", "2")).toEqual({ a: "", b: "2" });
  });
});

describe("compareUrl", () => {
  it("includes only the filled slots", () => {
    expect(compareUrl("im-test", 2026, "", "")).toBe("/events/im-test/2026/compare");
    expect(compareUrl("im-test", 2026, "1", "")).toBe("/events/im-test/2026/compare?a=1");
    expect(compareUrl("im-test", 2026, "1", "2")).toBe("/events/im-test/2026/compare?a=1&b=2");
  });
});
