import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  asRole,
  createFixture,
  dbAvailable,
  destroyFixture,
  one,
  pool,
  type Fixture,
} from "./helpers";

const available = await dbAvailable();

/**
 * Public opening status data path (migration 20261127130100_public_closures.sql). The rows are
 * placed beyond the booking window so other test files that pick open days are unaffected.
 */
describe.skipIf(!available)("public clinic-wide closures", () => {
  let f: Fixture;
  let far: { holiday: string; unavailable: string; leave: string; past: string };

  beforeAll(async () => {
    f = await createFixture();
    far = await one(
      `select (today + 300)::text as holiday, (today + 301)::text as unavailable,
              (today + 302)::text as leave, (today - 3)::text as past
         from (select (now() at time zone c.timezone)::date as today from clinics c limit 1) t`,
    );
    await pool.query(
      `insert into blocked_dates (doctor_id, start_date, end_date, kind, reason) values
         (null, $1, $1, 'holiday', $5 || ' public holiday'),
         (null, $2, $2, 'unavailable', $5 || ' private staff note'),
         ($6, $3, $3, 'unavailable', $5 || ' doctor leave note'),
         (null, $4, $4, 'holiday', $5 || ' past holiday')`,
      [far.holiday, far.unavailable, far.leave, far.past, f.tag, f.doctorId],
    );
  });
  afterAll(async () => {
    await destroyFixture(f);
    await pool.end();
  });

  async function closuresAsVisitor() {
    return asRole("anon", null, async (client) => {
      const result = await client.query<{
        start_date: string;
        end_date: string;
        kind: string;
        label: string;
      }>(`select start_date::text, end_date::text, kind, label from public.get_public_closures()`);
      return result.rows;
    });
  }

  it("includes clinic-wide unavailable blocks as well as holidays", async () => {
    const rows = await closuresAsVisitor();
    expect(rows).toContainEqual({
      start_date: far.holiday,
      end_date: far.holiday,
      kind: "holiday",
      label: `${f.tag} public holiday`,
    });
    expect(rows).toContainEqual({
      start_date: far.unavailable,
      end_date: far.unavailable,
      kind: "unavailable",
      label: "",
    });
  });

  it("never exposes staff notes or a single doctor's leave", async () => {
    const rows = await closuresAsVisitor();
    const text = JSON.stringify(rows);
    expect(text).not.toContain("private staff note");
    expect(text).not.toContain("doctor leave note");
    expect(rows.some((row) => row.start_date === far.leave)).toBe(false);
  });

  it("omits closures that have already ended", async () => {
    const rows = await closuresAsVisitor();
    expect(rows.some((row) => row.start_date === far.past)).toBe(false);
  });
});
