import { describe, it, expect } from "vitest";
import {
  clearMissingPasses,
  formatSeconds,
  netColor,
  netLabel,
  formatDate,
  overallNet,
  parseTime,
  passCount,
  rankLabel,
  statusLabel,
  sumNet,
  yearsLabel,
} from "./formatting";

// ─── formatSeconds ────────────────────────────────────────────────────────────

describe("formatSeconds", () => {
  it("returns — for null", () => {
    expect(formatSeconds(null)).toBe("—");
  });

  it("formats zero as 0:00", () => {
    expect(formatSeconds(0)).toBe("0:00");
  });

  it("formats sub-minute durations", () => {
    expect(formatSeconds(45)).toBe("0:45");
  });

  it("formats exactly one minute", () => {
    expect(formatSeconds(60)).toBe("1:00");
  });

  it("formats minutes and seconds", () => {
    expect(formatSeconds(75)).toBe("1:15");
  });

  it("zero-pads seconds below 10", () => {
    expect(formatSeconds(65)).toBe("1:05");
  });

  it("formats exactly one hour", () => {
    expect(formatSeconds(3600)).toBe("1:00:00");
  });

  it("formats hours, minutes, and seconds", () => {
    expect(formatSeconds(3661)).toBe("1:01:01");
  });

  it("zero-pads minutes and seconds in hh:mm:ss format", () => {
    expect(formatSeconds(3605)).toBe("1:00:05");
  });

  it("handles large values (marathon finish time)", () => {
    // 3h 59m 59s
    expect(formatSeconds(14399)).toBe("3:59:59");
  });

  it("truncates fractional seconds", () => {
    expect(formatSeconds(75.9)).toBe("1:15");
  });
});

// ─── netColor ─────────────────────────────────────────────────────────────────

describe("netColor", () => {
  it("returns empty string for null", () => {
    expect(netColor(null)).toBe("");
  });

  it("returns empty string for zero", () => {
    expect(netColor(0)).toBe("");
  });

  it("returns gain class for positive net", () => {
    expect(netColor(1)).toBe("text-gain");
    expect(netColor(50)).toBe("text-gain");
  });

  it("returns loss class for negative net", () => {
    expect(netColor(-1)).toBe("text-loss");
    expect(netColor(-50)).toBe("text-loss");
  });
});

// ─── netLabel ─────────────────────────────────────────────────────────────────

describe("netLabel", () => {
  it("returns — for null", () => {
    expect(netLabel(null)).toBe("—");
  });

  it("returns 0 for zero without a sign prefix", () => {
    expect(netLabel(0)).toBe("0");
  });

  it("prefixes positive values with +", () => {
    expect(netLabel(1)).toBe("+1");
    expect(netLabel(42)).toBe("+42");
  });

  it("returns negative values as-is", () => {
    expect(netLabel(-1)).toBe("-1");
    expect(netLabel(-42)).toBe("-42");
  });

  it("separates thousands", () => {
    expect(netLabel(1234)).toBe("+1,234");
    expect(netLabel(-4108)).toBe("-4,108");
  });
});

describe("formatDate", () => {
  it("uses the stored calendar day regardless of time zone", () => {
    expect(formatDate(new Date("2025-08-03T00:00:00Z"))).toBe("August 3, 2025");
  });

  it("supports short months", () => {
    expect(formatDate(new Date("2025-08-03T00:00:00Z"), "short")).toBe("Aug 3, 2025");
  });
});

describe("sumNet", () => {
  it("treats missing legs as zero", () => {
    expect(sumNet([{ net: 5 }, { net: null }, { net: -2 }])).toBe(3);
    expect(sumNet([])).toBe(0);
  });
});

describe("rankLabel", () => {
  it("formats a rank, or returns null without one", () => {
    expect(rankLabel(1234)).toBe("#1,234");
    expect(rankLabel(null)).toBeNull();
  });
});

describe("clearMissingPasses", () => {
  const leg = (timeSeconds: number | null, gained: number, lost: number) => ({
    timeSeconds,
    gained,
    lost,
    net: gained - lost,
  });

  it("blanks the first leg without a time and everything after it", () => {
    const nets = clearMissingPasses([leg(523, 15, 21), leg(null, 0, 0), leg(1800, 0, 0)]);
    expect(nets.map((l) => l.net)).toEqual([-6, null, null]);
  });

  it("keeps real zeros", () => {
    const legs = [leg(523, 0, 0), leg(60, 2, 2)];
    expect(clearMissingPasses(legs)).toEqual(legs);
  });
});

describe("overallNet", () => {
  it("only totals finishers", () => {
    expect(overallNet("FIN", [{ net: 5 }, { net: -2 }])).toBe(3);
    expect(overallNet("DNF", [{ net: 385 }, { net: 61 }])).toBeNull();
    expect(overallNet("FIN", [{ net: null }])).toBeNull();
  });
});

describe("passCount", () => {
  it("signs counts but not zero", () => {
    expect(passCount(61, "+")).toBe("+61");
    expect(passCount(18, "-")).toBe("-18");
    expect(passCount(0, "+")).toBe("0");
    expect(passCount(0, "-")).toBe("0");
    expect(passCount(null, "+")).toBe("—");
  });
});

describe("parseTime", () => {
  it("parses finish times", () => {
    expect(parseTime("9:22:35")).toBe(33755);
    expect(parseTime("58:07")).toBe(3487);
  });

  it("returns null for anything else", () => {
    expect(parseTime(null)).toBeNull();
    expect(parseTime("--:--:--")).toBeNull();
    expect(parseTime("DNF")).toBeNull();
  });
});

describe("statusLabel", () => {
  it("spells out non-finishers only", () => {
    expect(statusLabel("DNF")).toBe("Did not finish");
    expect(statusLabel("FIN")).toBeNull();
  });
});

describe("yearsLabel", () => {
  it("shortens an unbroken run of three or more years", () => {
    expect(yearsLabel([2026, 2025, 2024, 2023, 2022])).toBe("2022–2026");
  });

  it("lists short or broken runs", () => {
    expect(yearsLabel([2024])).toBe("2024");
    expect(yearsLabel([2025, 2026])).toBe("2026, 2025");
    expect(yearsLabel([2026, 2024, 2022])).toBe("2026, 2024, 2022");
  });
});
