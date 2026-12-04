import { MapPin, Navigation, Phone } from "lucide-react";

import { cn } from "@/lib/cn";
import type { OpenStatus } from "@/lib/open-status";

/**
 * The thin strip above the header that real clinic sites carry: are they open, where are they, how
 * do I call. Large screens show address and phone; phones (where Call is pinned to the bottom of
 * the screen) show the open or closed status and a directions link instead.
 */
export function UtilityBar({
  status,
  address,
  phone,
  phoneHref,
  directionsHref,
}: {
  status: OpenStatus | null;
  address: string;
  phone: string;
  phoneHref: string;
  directionsHref: string;
}) {
  return (
    <div className="border-b border-sand-200 bg-sand-50 text-[0.8125rem] text-ink-700">
      <div className="container-page flex items-center justify-between gap-4 lg:h-9">
        {status ? (
          <p className="flex min-w-0 items-center gap-2 py-2.5 lg:py-0">
            <span
              aria-hidden="true"
              className={cn(
                "size-2 shrink-0 rounded-full",
                status.isOpen ? "bg-sage-500" : "bg-ink-400",
              )}
            />
            <span className="shrink-0 font-semibold text-ink-900">{status.label}</span>
            <span className="truncate">&middot; {status.detail}</span>
          </p>
        ) : (
          <span />
        )}
        <a
          href={directionsHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xs font-semibold text-brand-700 hover:text-brand-800 lg:hidden"
        >
          <Navigation className="size-3.5" aria-hidden="true" /> Directions
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        <p className="hidden items-center gap-5 lg:flex">
          <span className="flex items-center gap-1.5">
            <MapPin className="size-3.5 text-brand-600" aria-hidden="true" />
            {address}
          </span>
          <a
            href={phoneHref}
            className="flex items-center gap-1.5 font-semibold tabular-nums text-ink-900 hover:text-brand-700"
          >
            <Phone className="size-3.5 text-brand-600" aria-hidden="true" />
            {phone}
          </a>
        </p>
      </div>
    </div>
  );
}
