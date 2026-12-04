import type { ClinicHoursRow } from "@/lib/availability-summary";
import { weekdayOf } from "@/lib/datetime";

/** Local calendar date ("2026-12-03") and minutes after midnight of an instant in a time zone. */
function localParts(instant: Date, timeZone: string): { date: string; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "0";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

const toMinutes = (clock: string) => {
  const [hours = "0", minutes = "0"] = clock.split(":");
  return Number(hours) * 60 + Number(minutes);
};

/**
 * True when the instant falls inside the clinic's weekly opening hours (the merged hours of its
 * doctors). One-off closures are not considered: this is about the usual week.
 */
export function isDuringOpeningHours(
  instant: Date,
  hours: readonly ClinicHoursRow[],
  timeZone: string,
): boolean {
  const { date, minutes } = localParts(instant, timeZone);
  const row = hours.find((item) => item.weekday === weekdayOf(date));
  return (
    row?.ranges.some(
      (range) => minutes >= toMinutes(range.start) && minutes < toMinutes(range.end),
    ) ?? false
  );
}

/** How many of the given booking times fall outside opening hours. */
export function countOutsideOpeningHours(
  createdAt: readonly string[],
  hours: readonly ClinicHoursRow[],
  timeZone: string,
): { outside: number; total: number } {
  let outside = 0;
  for (const value of createdAt) {
    if (!isDuringOpeningHours(new Date(value), hours, timeZone)) outside += 1;
  }
  return { outside, total: createdAt.length };
}
