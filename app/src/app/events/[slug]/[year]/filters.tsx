"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDebouncedCallback } from "@/lib/use-debounced-callback";

interface Props {
  genders: string[];
  divisions: string[];
}

function withAll(allLabel: string, values: string[]) {
  return [{ value: "all", label: allLabel }, ...values.map((v) => ({ value: v, label: v }))];
}

export function EventFilters({ genders, divisions }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  function updateParam(key: string, value: string, method: "push" | "replace" = "push") {
    const params = new URLSearchParams(searchParams.toString());
    if (value && value !== "all") {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    params.delete("page");
    startTransition(() => {
      router[method](`${pathname}?${params.toString()}`, { scroll: false });
    });
  }

  // Wait until typing pauses, and replace rather than push so a search doesn't
  // leave a trail of partial queries behind the Back button.
  const updateSearch = useDebouncedCallback(
    (value: string) => updateParam("q", value, "replace"),
    200
  );

  const genderValue: string = searchParams.get("gender") ?? "all";
  const divisionValue: string = searchParams.get("division") ?? "all";

  // Passed to Select as well, so the closed menu shows the label, not the value.
  const genderItems = withAll("All genders", genders);
  const divisionItems = withAll("All divisions", divisions);

  return (
    <div className="mb-6">
      <p className="text-muted-foreground mb-2 text-xs font-semibold tracking-wider uppercase">
        Filters
      </p>
      <div className="flex flex-wrap gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="filter-search" className="text-muted-foreground text-xs font-medium">
            Search
          </label>
          <Input
            id="filter-search"
            placeholder="Name or bib…"
            defaultValue={searchParams.get("q") ?? ""}
            onChange={(e) => updateSearch(e.target.value)}
            className="w-56"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="filter-gender" className="text-muted-foreground text-xs font-medium">
            Gender
          </label>
          <Select
            items={genderItems}
            value={genderValue}
            onValueChange={(v) => updateParam("gender", v ?? "")}
          >
            <SelectTrigger id="filter-gender" className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {genderItems.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="filter-division" className="text-muted-foreground text-xs font-medium">
            Division
          </label>
          <Select
            items={divisionItems}
            value={divisionValue}
            onValueChange={(v) => updateParam("division", v ?? "")}
          >
            <SelectTrigger id="filter-division" className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {divisionItems.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}
