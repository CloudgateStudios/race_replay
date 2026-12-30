"use client";

import { useRouter } from "next/navigation";
import { compareUrl, markCompareOpened } from "@/lib/compare";

interface Props {
  slug: string;
  year: number;
  a?: string;
  b?: string;
  className?: string;
  children: React.ReactNode;
}

/**
 * Opens a comparison. A button rather than a link on purpose: every pair of
 * athletes has its own URL, and crawlers that follow them never run out.
 */
export function CompareButton({ slug, year, a = "", b = "", className, children }: Props) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        markCompareOpened();
        router.push(compareUrl(slug, year, a, b));
      }}
      className={`cursor-pointer ${className ?? ""}`}
    >
      {children}
    </button>
  );
}
