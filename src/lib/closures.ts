/**
 * Public, sanitised clinic-wide closures (see `public.get_public_closures`).
 *
 * The booking engine treats every clinic-wide block as closed, whatever its kind, so the public
 * open/closed status must too. Only holidays carry a public label; other clinic-wide blocks are
 * shown without the staff note. Doctor-specific leave never reaches this list.
 */

export interface PublicClosure {
  startDate: string;
  endDate: string;
  kind: "holiday" | "unavailable";
  /** Public reason for a holiday; empty for other closures. */
  label: string;
}

export interface PublicClosureRow {
  start_date: string;
  end_date: string;
  kind: string;
  label: string;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Validates, de-duplicates and sorts the rows returned by the database. */
export function publicClosuresFrom(rows: readonly PublicClosureRow[]): PublicClosure[] {
  const seen = new Set<string>();
  const closures: PublicClosure[] = [];
  for (const row of rows) {
    if (!ISO_DATE.test(row.start_date) || !ISO_DATE.test(row.end_date)) continue;
    if (row.end_date < row.start_date) continue;
    const kind = row.kind === "holiday" ? "holiday" : "unavailable";
    const label = kind === "holiday" ? row.label.trim() : "";
    const key = `${row.start_date}:${row.end_date}:${kind}:${label}`;
    if (seen.has(key)) continue;
    seen.add(key);
    closures.push({ startDate: row.start_date, endDate: row.end_date, kind, label });
  }
  return closures.sort(
    (a, b) => a.startDate.localeCompare(b.startDate) || a.endDate.localeCompare(b.endDate),
  );
}
