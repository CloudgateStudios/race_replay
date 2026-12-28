#!/usr/bin/env node
/**
 * check-legs.mjs
 *
 * Fetches all timing points for an RTRT event and prints a leg summary.
 * Use this before scraping to verify leg names are correct and consistent
 * with what's already in the database.
 *
 * Usage:
 *   node scraper/check-legs.mjs <eventId> --appid <appid>
 *
 * Examples:
 *   node scraper/check-legs.mjs <event-id> --appid <id>
 */

import { cleanLabel } from "./lib/format.mjs";
import { fetchAllPoints, register, selectIntermediatePoints } from "./providers/rtrt.mjs";

// ─── Args ─────────────────────────────────────────────────────────────────────

const args = process.argv.slice(2);
const eventId = args.find((a) => !a.startsWith("--"));
const appidIdx = args.indexOf("--appid");
const appid = appidIdx !== -1 ? args[appidIdx + 1] : null;

if (!eventId || !appid || args[0] === "--help" || args[0] === "-h") {
  if (eventId && !appid) console.error("Error: --appid is required.\n");
  console.error("Usage: node scraper/check-legs.mjs <eventId> --appid <id>");
  process.exit(eventId && !appid ? 1 : 0);
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log(`\nChecking legs for event: ${eventId}`);
  console.log(`App ID: ${appid}\n`);

  const token = await register(appid);
  const allPoints = await fetchAllPoints(eventId, appid, token);

  if (!allPoints.length) {
    console.error(`No timing points found for event "${eventId}". Check the event ID.`);
    process.exit(1);
  }

  const startPoint  = allPoints.find((p) => p.isStart === "1");
  const finishPoint = allPoints.find((p) => p.isFinish === "1");
  const intermediate = selectIntermediatePoints(allPoints);
  const hidden = allPoints.filter(
    (p) =>
      p.publish !== "1" ||
      (p.isStart !== "1" && p.isFinish !== "1" && !intermediate.includes(p))
  );

  // ── Print summary ──────────────────────────────────────────────────────────

  console.log("═══════════════════════════════════════════════════════");
  console.log(`  ${allPoints.length} total timing points`);
  console.log("═══════════════════════════════════════════════════════\n");

  const legPoints = [
    ...(startPoint ? [{ ...startPoint, role: "START" }] : []),
    ...intermediate.map((p) => ({ ...p, role: "LEG" })),
    ...(finishPoint ? [{ ...finishPoint, role: "FINISH" }] : []),
  ];

  console.log("Legs that will be used for scraping:\n");
  console.log(
    "  #  Role      Name (raw)          Label (raw)              Cleaned leg name   km"
  );
  console.log(
    "  ─  ────────  ──────────────────  ───────────────────────  ─────────────────  ────"
  );

  legPoints.forEach((p, i) => {
    const role    = p.role.padEnd(8);
    const name    = (p.name || "").padEnd(18);
    const label   = (p.label || "").padEnd(23);
    const cleaned =
      p.role === "START"
        ? "(wave start)"
        : p.role === "FINISH"
        ? "Finish"
        : cleanLabel(p.label || p.name) || `Leg ${i}`;
    const km      = p.km ?? "—";
    console.log(`  ${String(i + 1).padStart(1)}  ${role}  ${name}  ${label}  ${cleaned.padEnd(17)}  ${km}`);
  });

  if (hidden.length) {
    console.log(`\nHidden / unpublished points (excluded from scraping):\n`);
    for (const p of hidden) {
      const reason = p.publish !== "1" ? "unpublished" : "hidden_in_badges";
      console.log(`  • ${p.name} — "${p.label}" @ ${p.km ?? "?"}km  [${reason}]`);
    }
  }

  const legNames = intermediate.map((p, i) => {
    const cleaned = cleanLabel(p.label || p.name);
    return cleaned || `Leg ${i + 1}`;
  });
  legNames.push("Finish");

  console.log(`\nFinal leg names for ingest:\n  ${legNames.join(", ")}`);
  console.log();
}

main().catch((e) => {
  console.error(`\nError: ${e.message}`);
  process.exit(1);
});
