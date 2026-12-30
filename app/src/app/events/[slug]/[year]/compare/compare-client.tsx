"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  COMPARE_API_PATH,
  wasCompareOpened,
  type CompareQuery,
  type CompareResponse,
} from "@/lib/compare";
import { AthletePicker } from "./athlete-picker";
import { ComparisonView } from "./comparison-view";

const TIMEOUT_MS = 20_000;

async function loadComparison(body: string): Promise<CompareResponse> {
  // BotID runs its own check before sending the request, where an abort signal
  // can't reach, so race against a timer instead.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Timed out")), TIMEOUT_MS);
  });
  try {
    const request = fetch(COMPARE_API_PATH, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
    const res = await Promise.race([request, timeout]);
    if (!res.ok) throw new Error(`Request failed: ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

interface Props {
  slug: string;
  year: number;
  genders: string[];
  divisions: string[];
}

/**
 * Loads the athletes named in the URL. Someone arriving by a compare button has
 * already clicked; anyone opening the URL directly is asked to first, so that
 * crawlers don't reach the database.
 */
export function CompareClient({ slug, year, genders, divisions }: Props) {
  const searchParams = useSearchParams();
  const [started, setStarted] = useState(wasCompareOpened);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; data: CompareResponse | null }>();

  const param = (name: string) => searchParams.get(name) ?? "";
  const a = param("a");
  const b = param("b");
  const query: CompareQuery = {
    slug,
    year,
    a,
    b,
    q: param("q"),
    gender: param("gender"),
    division: param("division"),
  };
  const body = JSON.stringify(query);
  const key = `${attempt} ${body}`;

  useEffect(() => {
    if (!started) return;
    let stale = false;
    loadComparison(body)
      .catch((err) => {
        console.error("Failed to load comparison:", err);
        return null;
      })
      .then((data) => {
        if (!stale) setResult({ key, data });
      });
    return () => {
      stale = true;
    };
  }, [started, body, key]);

  if (!started) {
    const both = a !== "" && b !== "";
    return (
      <div className="rounded-md border px-4 py-12 text-center">
        <p className="text-muted-foreground mb-4 text-sm">
          {both
            ? `See how bibs ${a} and ${b} compare, leg by leg.`
            : "Pick two athletes and see how they compare, leg by leg."}
        </p>
        <Button size="lg" onClick={() => setStarted(true)}>
          {both ? "Show comparison" : "Choose athletes"}
        </Button>
      </div>
    );
  }

  const loading = result?.key !== key;
  if (!loading && !result.data) {
    return (
      <div role="alert" className="rounded-md border px-4 py-12 text-center">
        <p className="mb-4 text-sm">Something went wrong loading these athletes.</p>
        <Button variant="outline" onClick={() => setAttempt((n) => n + 1)}>
          Try again
        </Button>
      </div>
    );
  }

  // Keep the last athletes on screen, dimmed, while the next ones load.
  const data = result?.data;
  if (!data) {
    return (
      <p role="status" className="text-muted-foreground py-12 text-center text-sm">
        Loading athletes…
      </p>
    );
  }
  const { athleteA, athleteB, choices } = data;

  return (
    <div aria-busy={loading} className={loading ? "opacity-60 transition-opacity" : undefined}>
      {athleteA && athleteB ? (
        <ComparisonView slug={slug} year={year} athleteA={athleteA} athleteB={athleteB} />
      ) : (
        <AthletePicker
          slug={slug}
          year={year}
          bibA={a}
          bibB={b}
          athleteAName={athleteA?.name}
          athleteBName={athleteB?.name}
          athletes={choices}
          genders={genders}
          divisions={divisions}
        />
      )}
    </div>
  );
}
