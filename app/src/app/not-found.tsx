import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <p className="text-muted-foreground mb-2 font-mono text-sm">404</p>
      <h1 className="mb-4 text-3xl font-black tracking-tight uppercase">Page not found</h1>
      <p className="text-muted-foreground mb-8 max-w-sm text-sm leading-relaxed">
        We couldn&apos;t find that race, year or athlete. It may not have been added yet.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/races" className={buttonVariants({ size: "lg" })}>
          Browse all races
        </Link>
        <Link href="/request-race" className={buttonVariants({ size: "lg", variant: "outline" })}>
          Request a race
        </Link>
      </div>
    </div>
  );
}
