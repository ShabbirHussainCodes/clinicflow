import { describe, expect, it } from "vitest";

import { countOutsideOpeningHours, isDuringOpeningHours } from "@/lib/after-hours";
import type { ClinicHoursRow } from "@/lib/availability-summary";

const TZ = "Asia/Kolkata";
// Monday to Saturday 09:00-13:00 and 17:00-19:40; Sunday closed. (weekday 0 = Sunday)
const week: ClinicHoursRow[] = [
  { weekday: 0, ranges: [] },
  ...[1, 2, 3, 4, 5, 6].map((weekday) => ({
    weekday,
    ranges: [
      { start: "09:00", end: "13:00" },
      { start: "17:00", end: "19:40" },
    ],
  })),
];

// 2026-12-07 is a Monday; Kolkata is UTC+5:30.
const at = (local: string) => new Date(`${local}+05:30`);

describe("opening hours check", () => {
  it("is true inside a range and false in the gaps", () => {
    expect(isDuringOpeningHours(at("2026-12-07T09:00:00"), week, TZ)).toBe(true);
    expect(isDuringOpeningHours(at("2026-12-07T12:59:00"), week, TZ)).toBe(true);
    expect(isDuringOpeningHours(at("2026-12-07T13:00:00"), week, TZ)).toBe(false); // end is exclusive
    expect(isDuringOpeningHours(at("2026-12-07T15:00:00"), week, TZ)).toBe(false); // lunch gap
    expect(isDuringOpeningHours(at("2026-12-07T21:30:00"), week, TZ)).toBe(false);
    expect(isDuringOpeningHours(at("2026-12-07T03:00:00"), week, TZ)).toBe(false);
  });

  it("uses the clinic's calendar day, not the server's", () => {
    // 23:30 UTC on Sunday is 05:00 on Monday in Kolkata: still before opening.
    expect(isDuringOpeningHours(new Date("2026-12-06T23:30:00Z"), week, TZ)).toBe(false);
    // 03:45 UTC on Monday is 09:15 in Kolkata: open.
    expect(isDuringOpeningHours(new Date("2026-12-07T03:45:00Z"), week, TZ)).toBe(true);
  });

  it("treats a closed day as outside hours all day", () => {
    expect(isDuringOpeningHours(at("2026-12-06T10:00:00"), week, TZ)).toBe(false);
  });

  it("counts the bookings made outside opening hours", () => {
    const times = [
      "2026-12-07T10:00:00+05:30", // open
      "2026-12-07T22:10:00+05:30", // night
      "2026-12-06T10:00:00+05:30", // Sunday
      "2026-12-08T17:30:00+05:30", // evening session
    ];
    expect(countOutsideOpeningHours(times, week, TZ)).toEqual({ outside: 2, total: 4 });
    expect(countOutsideOpeningHours([], week, TZ)).toEqual({ outside: 0, total: 0 });
  });
});
