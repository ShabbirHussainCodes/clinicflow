"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/cn";

/**
 * The detailed filters. On phones they sit behind a "Filters" button (open from the start when a
 * filter is already in use); from the `sm` size up they are always shown. The fields stay in the
 * form either way, so the page also works without JavaScript on larger screens.
 */
export function MoreFilters({
  activeCount,
  children,
}: {
  activeCount: number;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(activeCount > 0);
  const panel = useId();
  return (
    <>
      <button
        type="button"
        className="mt-4 flex min-h-11 w-full items-center justify-between rounded-sm border border-sand-300 bg-surface px-4 text-left font-semibold text-ink-900 hover:bg-sand-50 sm:hidden"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen((value) => !value)}
      >
        <span>
          Filters
          {activeCount > 0 ? (
            <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-sm text-brand-800">
              {activeCount} in use
            </span>
          ) : null}
        </span>
        <ChevronDown
          className={cn(
            "size-5 text-ink-500 motion-safe:transition-transform",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>
      <div
        id={panel}
        className={cn(
          "gap-4 sm:mt-4 sm:grid sm:grid-cols-2 lg:grid-cols-3",
          open ? "mt-4 grid" : "hidden",
        )}
      >
        {children}
      </div>
    </>
  );
}
