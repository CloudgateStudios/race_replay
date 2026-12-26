"use client";

import { useRouter } from "next/navigation";
import { TableRow } from "@/components/ui/table";

/**
 * Table row that follows `href` when clicked anywhere. The links inside the row
 * stay the way in for keyboards, screen readers and opening in a new tab.
 */
export function PickerRow({ href, children }: { href: string; children: React.ReactNode }) {
  const router = useRouter();

  return (
    <TableRow
      className="hover:bg-muted/50 cursor-pointer"
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a")) return;
        router.push(href);
      }}
    >
      {children}
    </TableRow>
  );
}
