#!/usr/bin/env node
/**
 * test-raceresults360.mjs
 *
 * Unit tests for the raceresults360 provider's pure transformation logic.
 * No network calls are made.
 *
 * Usage: node scraper/test-raceresults360.mjs
 */

import {
  normalizeDivision,
  parseClock,
  parseRaceUrl,
  transformAthletes,
} from "./providers/raceresults360.mjs";

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅  ${message}`);
    passed++;
  } else {
    console.log(`  ❌  ${message}`);
    failed++;
  }
}

// ─── parseRaceUrl ─────────────────────────────────────────────────────────────

console.log("\n[1] parseRaceUrl");
{
  const full = parseRaceUrl("https://trinitytiming.com/results/#/race/AbC123/2/");
  assert(full.raceKey === "AbC123" && full.event === "2", "reads race key and event");
  assert(parseRaceUrl("https://x.com/#/race/AbC123").event === null, "event is optional");
  let threw = false;
  try {
    parseRaceUrl("https://x.com/results");
  } catch {
    threw = true;
  }
  assert(threw, "throws when the URL has no race key");
}

// ─── parseClock ───────────────────────────────────────────────────────────────

console.log("\n[2] parseClock");
assert(parseClock("1:02:03") === 3723, "H:MM:SS");
assert(parseClock("05:17") === 317, "MM:SS");
assert(parseClock("") === null && parseClock(null) === null, "missing → null");
assert(parseClock("DNF") === null && parseClock("42") === null, "malformed → null");

// ─── normalizeDivision ────────────────────────────────────────────────────────

console.log("\n[3] normalizeDivision");
assert(normalizeDivision("M 30-34") === "Male 30-34", "male age group");
assert(normalizeDivision("F 30-34") === "Female 30-34", "female age group");
assert(normalizeDivision("T COED") === "Mixed Relay", "relay division");
assert(normalizeDivision(" Athena ") === "Athena", "others only trimmed");
assert(normalizeDivision(undefined) === "", "missing → empty");

// ─── transformAthletes ────────────────────────────────────────────────────────

const RACE_DATE_MS = Date.parse("2026-08-02T00:00:00Z");
const DAY = RACE_DATE_MS / 1000;

// Starts at 07:00:00 (25200s) and finishes in 56:00.
const base = {
  "NO.": 10,
  "FIRST NAME": "Ann",
  "LAST NAME": "Lee",
  "TEAM NAME": "Tri Club",
  EMAIL: "private@example.com",
  SEX: "F",
  DIV: "F 30-34",
  DIVP: "1",
  CITY: "Naperville",
  STATE: "IL",
  WAVE_START: "7:00:00",
  SWIM: "6:00",
  SWIM_TOD: "7:06:00",
  T1: "1:00",
  T1_TOD: "7:07:00",
  BIKE: "30:00",
  BIKE_TOD: "7:37:00",
  T2: "1:00",
  T2_TOD: "7:38:00",
  RUN: "18:00",
  FIN_TOD: "7:56:00",
  FINALTM: "56:00",
};
const run = (...rows) =>
  transformAthletes(
    rows.map((r) => ({ row: { ...base, ...r }, isRelay: r.isRelay ?? false })),
    RACE_DATE_MS
  );

console.log("\n[4] finisher");
{
  const { athletes, legNames, startEpochs } = run({});
  const a = athletes[0];
  assert(legNames.join() === "Swim,Transition1,Bike,Transition2,Run", "leg names");
  assert(a.bib === "10" && a.name === "Ann Lee" && a.team === "Tri Club", "identity fields");
  assert(a.gender === "Female" && a.division === "Female 30-34", "gender and division");
  assert(a.city === "Naperville, IL", "city and state joined");
  assert(a.status === "FIN" && a.finishSecs === 3360, "status and finish time");
  assert(startEpochs.get("10") === DAY + 25200, "start epoch");
  assert(a.legSecs.Bike === 1800 && a.legEpochs.Bike === DAY + 27420, "leg time and epoch");
  assert(!JSON.stringify(athletes).includes("private@example.com"), "email never reaches output");
}

console.log("\n[5] missing and rolled-over times of day");
{
  const missing = run({ T1_TOD: "" }).athletes[0];
  assert(missing.legEpochs.Transition1 === DAY + 25620, "missing TOD falls back to leg time");

  // 12h clock: starts 11:50, exits the swim at "12:10", leaves T1 at "1:00" pm.
  const pm = run({ WAVE_START: "11:50:00", SWIM_TOD: "12:10:00", T1_TOD: "1:00:00" }).athletes[0];
  assert(pm.legEpochs.Transition1 === DAY + 13 * 3600, "rolls 12h clock past noon");
}

console.log("\n[6] DNF and DSQ");
{
  const dnf = run({ RUN: "", FIN_TOD: "", FINALTM: "" }).athletes[0];
  assert(dnf.status === "DNF" && dnf.finishSecs === null, "no finish → DNF");
  assert(dnf.legSecs.Bike === 1800 && dnf.legEpochs.Run === null, "DNF keeps completed legs");

  // Ingest only knows FIN, DNF, DSQ and DNS, and treats anything else as FIN.
  const dsq = run({ DQ: "Course cut" }).athletes[0];
  assert(dsq.status === "DSQ", "disqualified → DSQ");
  assert(dsq.overallRank === null && dsq.divisionRank === null, "DSQ is unranked");
}

console.log("\n[7] merged events");
{
  const { athletes } = run(
    { "NO.": 1, SEX: "M", DIV: "M 30-34", FINALTM: "58:00" },
    { "NO.": 2, FINALTM: "55:00" },
    { "NO.": 3, isRelay: true, "TEAM NAME": "Fast Four", DIV: "T COED", FINALTM: "54:00" },
    { "NO.": 4, FINALTM: "57:00" },
    { "NO.": 5, FINALTM: "" }
  );
  const by = Object.fromEntries(athletes.map((a) => [a.bib, a]));
  assert(athletes.map((a) => a.bib).join() === "3,2,4,1,5", "sorted by finish, DNF last");
  assert(by[4].overallRank === 3 && by[4].genderRank === 2, "ranks recomputed across events");
  assert(by[3].name === "Fast Four" && by[3].gender === "Open", "relay uses team name");
  assert(by[3].team === "" && by[3].division === "Mixed Relay", "relay team and division");
  assert(by[2].categoryTotals.overall === 4, "totals count finishers only");
  assert(by[2].categoryTotals.gender === 2, "gender total");
}

// ─── Summary ──────────────────────────────────────────────────────────────────

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed > 0 ? 1 : 0);
