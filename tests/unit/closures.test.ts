import { describe, expect, it } from "vitest";

import { publicClosuresFrom } from "@/lib/closures";
import { getOpenStatus } from "@/lib/open-status";

const rows = [
  { weekday: 1, ranges: [{ start: "09:00", end: "13:00" }] },
  { weekday: 2, ranges: [{ start: "09:00", end: "13:00" }] },
  { weekday: 3, ranges: [{ start: "09:00", end: "13:00" }] },
];
const ist = (date: string, time: string) => new Date(`${date}T${time}:00+05:30`);

describe("publicClosuresFrom", () => {
  it("keeps holiday labels, hides the note of other clinic-wide blocks and sorts by date", () => {
    expect(
      publicClosuresFrom([
        {
          start_date: "2026-10-07",
          end_date: "2026-10-07",
          kind: "unavailable",
          label: "staff note",
        },
        { start_date: "2026-10-05", end_date: "2026-10-06", kind: "holiday", label: " Diwali " },
      ]),
    ).toEqual([
      { startDate: "2026-10-05", endDate: "2026-10-06", kind: "holiday", label: "Diwali" },
      { startDate: "2026-10-07", endDate: "2026-10-07", kind: "unavailable", label: "" },
    ]);
  });

  it("drops malformed or inverted ranges and duplicates", () => {
    expect(
      publicClosuresFrom([
        { start_date: "not-a-date", end_date: "2026-10-07", kind: "holiday", label: "" },
        { start_date: "2026-10-08", end_date: "2026-10-07", kind: "holiday", label: "" },
        { start_date: "2026-10-09", end_date: "2026-10-09", kind: "unavailable", label: "" },
        { start_date: "2026-10-09", end_date: "2026-10-09", kind: "unavailable", label: "x" },
      ]),
    ).toEqual([{ startDate: "2026-10-09", endDate: "2026-10-09", kind: "unavailable", label: "" }]);
  });
});

describe("open status with clinic-wide closures", () => {
  it("shows closed during a clinic-wide unavailable block, exactly like a holiday", () => {
    for (const kind of ["holiday", "unavailable"]) {
      const closures = publicClosuresFrom([
        { start_date: "2026-10-05", end_date: "2026-10-05", kind, label: "" },
      ]);
      expect(
        getOpenStatus({
          rows,
          closures,
          timeZone: "Asia/Kolkata",
          now: ist("2026-10-05", "10:00"),
        }),
      ).toEqual({ isOpen: false, label: "Closed now", detail: "opens tomorrow 9:00 AM" });
    }
  });

  it("uses the clinic's timezone for the day boundary of a closure", () => {
    const closures = publicClosuresFrom([
      { start_date: "2026-10-06", end_date: "2026-10-06", kind: "unavailable", label: "" },
    ]);
    // 23:30 UTC on the 5th is already 05:00 on the 6th in India: the closed day has started.
    const status = getOpenStatus({
      rows,
      closures,
      timeZone: "Asia/Kolkata",
      now: new Date("2026-10-05T23:30:00Z"),
    });
    // Tuesday the 6th is closed, so it opens on Wednesday; with UTC dates it would say "today".
    expect(status).toEqual({
      isOpen: false,
      label: "Closed now",
      detail: "opens tomorrow 9:00 AM",
    });
  });
});
