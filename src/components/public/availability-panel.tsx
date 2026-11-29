import Link from "next/link";
import { ArrowRight, CalendarClock } from "lucide-react";

import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { DoctorNextAvailable } from "@/lib/data/next-slots";

function bookingHref(item: DoctorNextAvailable, slotStart: string): string {
  return `/book?${new URLSearchParams({
    service: item.serviceSlug,
    doctor: item.doctorSlug,
    date: item.date,
    time: slotStart,
  }).toString()}`;
}

/**
 * The next free times for each doctor, straight from the booking database. Every time is a link
 * that opens the booking form with that doctor, service and time already chosen. When nothing can
 * be shown (no free time soon, or the lookup failed) it says so plainly and links to the full
 * calendar instead of inventing times.
 */
export function AvailabilityPanel({
  items,
  phone,
  phoneHref,
}: {
  items: DoctorNextAvailable[];
  phone: string;
  phoneHref: string;
}) {
  return (
    <section aria-labelledby="next-heading" className="bg-sage-100/70">
      <div className="container-page py-10 sm:py-12">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="eyebrow flex items-center gap-2">
              <CalendarClock className="size-4" aria-hidden="true" /> From the live booking calendar
            </p>
            <h2 id="next-heading" className="mt-2 text-2xl sm:text-[1.75rem]">
              Prefer booking online? See the next free times.
            </h2>
          </div>
          {items.length > 0 ? (
            <Link
              href="/book"
              className="inline-flex min-h-11 items-center gap-1.5 self-start rounded-xs font-semibold text-brand-700 hover:text-brand-800 sm:self-auto"
            >
              See all dates <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          ) : null}
        </div>

        {items.length === 0 ? (
          <div className="mt-6 flex flex-col gap-4 rounded-lg bg-surface p-5 shadow-card sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <p className="text-ink-700">
              No times to show here right now. Open the booking calendar to see every free date, or
              call us on <span className="whitespace-nowrap tabular-nums">{phone}</span>.
            </p>
            <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
              <ButtonLink href="/book">Open the calendar</ButtonLink>
              <a
                href={phoneHref}
                className="inline-flex min-h-11 items-center justify-center rounded-sm px-3 font-semibold text-brand-700 hover:text-brand-800"
              >
                Call the clinic
              </a>
            </div>
          </div>
        ) : (
          <ul
            className={cn(
              "mt-6 grid gap-4 sm:grid-cols-2",
              items.length >= 3 && "lg:grid-cols-3",
              items.length >= 4 && "xl:grid-cols-4",
            )}
          >
            {items.map((item) => (
              <li
                key={item.doctorSlug}
                className="flex flex-col rounded-lg bg-surface p-5 shadow-card"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="font-semibold leading-snug text-ink-900">{item.doctorName}</p>
                  <p className="shrink-0 rounded-full bg-brand-50 px-2.5 py-0.5 text-sm font-semibold text-brand-800">
                    {item.dayLabel}
                  </p>
                </div>
                <p className="mt-1 text-sm text-ink-500">
                  {item.specialization} &middot; {item.serviceName}
                </p>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {item.slots.map((slot) => (
                    <li key={slot.start}>
                      <Link
                        href={bookingHref(item, slot.start)}
                        aria-label={`Book ${slot.label} ${item.dayLabel} with ${item.doctorName}`}
                        className="inline-flex min-h-11 min-w-[5.25rem] items-center justify-center rounded-sm border border-sand-300 bg-surface px-3 text-sm font-semibold tabular-nums text-ink-900 transition-colors duration-150 hover:border-brand-700 hover:bg-brand-700 hover:text-white"
                      >
                        {slot.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
