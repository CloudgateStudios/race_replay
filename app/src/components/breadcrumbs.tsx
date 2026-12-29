import { Fragment } from "react";
import Link from "next/link";

interface Crumb {
  label: string;
  /** Omit for the current page. */
  href?: string;
}

/** Breadcrumb trail that always starts at the race list. */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <div className="text-muted-foreground mb-1 text-sm">
      <Link href="/races" className="hover:text-primary-text transition-colors">
        All races
      </Link>
      {items.map(({ label, href }) => (
        <Fragment key={label}>
          <span className="mx-1">›</span>
          {href ? (
            <Link href={href} className="hover:text-primary-text transition-colors">
              {label}
            </Link>
          ) : (
            <span className="text-foreground">{label}</span>
          )}
        </Fragment>
      ))}
    </div>
  );
}
