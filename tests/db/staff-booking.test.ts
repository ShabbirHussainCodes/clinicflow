import { randomUUID } from "node:crypto";

import type { PoolClient } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  asRole,
  book,
  createAdminUser,
  createFixture,
  createOutsiderUser,
  dbAvailable,
  deleteAuthUsers,
  destroyFixture,
  expectSqlState,
  nextPhone,
  one,
  pool,
  rows,
  startOf,
  type Fixture,
} from "./helpers";

const available = await dbAvailable();

interface StaffResult {
  ok: boolean;
  id?: string;
  reference?: string;
  status?: string;
  replayed?: boolean;
  error?: string;
  field?: string;
}

interface StaffBooking {
  attemptId?: string;
  startAt: string;
  phone?: string;
  name?: string;
  source?: string;
  status?: string;
  consent?: boolean;
  reason?: string | null;
}

/**
 * Staff phone / walk-in booking (migration 20261128100000_staff_booking.sql): same availability
 * rules as online booking, administrators only, idempotent per attempt, source and staff recorded.
 */
describe.skipIf(!available)("staff booking", () => {
  let f: Fixture;
  let adminId: string;
  let inactiveAdminId: string;
  let outsiderId: string;

  beforeAll(async () => {
    f = await createFixture();
    adminId = await createAdminUser(true);
    inactiveAdminId = await createAdminUser(false);
    outsiderId = await createOutsiderUser();
  });
  afterAll(async () => {
    await destroyFixture(f);
    await deleteAuthUsers([adminId, inactiveAdminId, outsiderId]);
    await pool.end();
  });

  const SQL = `select public.admin_create_appointment(
      $1, $2, $3, $4::timestamptz, $5, $6, $7, $8, $9, null, null, $10) as r`;

  function params(input: StaffBooking) {
    return [
      input.attemptId ?? randomUUID(),
      f.doctorId,
      f.serviceId,
      input.startAt,
      input.name ?? `DBTEST staff ${f.tag}`,
      input.phone ?? nextPhone(),
      input.source ?? "phone",
      input.status ?? "confirmed",
      input.consent ?? true,
      input.reason ?? null,
    ];
  }

  async function staffBook(
    input: StaffBooking,
    userId: string = adminId,
    client?: PoolClient,
  ): Promise<StaffResult> {
    const run = async (c: PoolClient) =>
      (await c.query(SQL, params(input))).rows[0].r as StaffResult;
    return client ? run(client) : asRole("authenticated", userId, run);
  }

  it("refuses anyone who is not an active administrator", async () => {
    const startAt = await startOf(await f.day(1), "09:00");
    for (const userId of [null, outsiderId, inactiveAdminId]) {
      const client = await pool.connect();
      try {
        await client.query("begin");
        await client.query(`set local role ${userId ? "authenticated" : "anon"}`);
        if (userId) {
          await client.query("select set_config('request.jwt.claims', $1, true)", [
            JSON.stringify({ sub: userId, role: "authenticated" }),
          ]);
        }
        // anon has no EXECUTE privilege (42501 too); signed-in non-admins fail require_admin().
        await expectSqlState(client, SQL, "42501", params({ startAt }));
      } finally {
        await client.query("rollback");
        client.release();
      }
    }
    const count = await one<{ n: number }>(
      `select count(*)::int as n from appointments where doctor_id = $1 and start_at = $2`,
      [f.doctorId, startAt],
    );
    expect(count.n).toBe(0);
  });

  it("creates the appointment with the chosen status and records source and staff member", async () => {
    const startAt = await startOf(await f.day(1), "09:30");
    const result = await staffBook({ startAt, source: "walk_in", status: "confirmed" });
    expect(result).toMatchObject({ ok: true, status: "confirmed", replayed: false });

    const row = await one<{ status: string; source: string; consent_given: boolean }>(
      `select status, source, consent_given from appointments where id = $1`,
      [result.id],
    );
    expect(row).toEqual({ status: "confirmed", source: "walk_in", consent_given: true });

    const history = await rows<{
      event: string;
      to_status: string;
      changed_by: string;
      source: string;
    }>(
      `select event, to_status, changed_by, metadata ->> 'source' as source
       from appointment_status_history where appointment_id = $1`,
      [result.id],
    );
    expect(history).toEqual([
      { event: "created", to_status: "confirmed", changed_by: adminId, source: "walk_in" },
    ]);

    const pending = await staffBook({
      startAt: await startOf(await f.day(1), "10:00"),
      status: "pending",
    });
    expect(pending).toMatchObject({ ok: true, status: "pending" });
  });

  it("returns the same appointment for a double click or retry, and books exactly once", async () => {
    const startAt = await startOf(await f.day(2), "09:00");
    const input = { attemptId: randomUUID(), startAt, phone: nextPhone() };
    const results = await Promise.all([1, 2, 3, 4].map(() => staffBook(input)));
    const created = results.filter((r) => r.ok && !r.replayed);
    expect(created).toHaveLength(1);
    expect(results.every((r) => r.ok && r.id === created[0]!.id)).toBe(true);

    const counts = await one<{ appointments: number; history: number; events: number }>(
      `select
         (select count(*)::int from appointments where patient_phone = $1) as appointments,
         (select count(*)::int from appointment_status_history where appointment_id = $2) as history,
         (select count(*)::int from automation_events
            where event_type = 'appointment.created' and appointment_id = $2) as events`,
      [input.phone, created[0]!.id],
    );
    expect(counts).toEqual({ appointments: 1, history: 1, events: 1 });
  });

  it("does not reuse an attempt for different details", async () => {
    const attemptId = randomUUID();
    const first = await staffBook({ attemptId, startAt: await startOf(await f.day(3), "09:00") });
    expect(first.ok).toBe(true);
    const other = await staffBook({ attemptId, startAt: await startOf(await f.day(3), "09:30") });
    expect(other).toMatchObject({ ok: false, error: "attempt_mismatch", id: first.id });
    const changedStatus = await staffBook({
      attemptId,
      startAt: await startOf(await f.day(3), "09:00"),
      status: "pending",
    });
    expect(changedStatus).toMatchObject({ ok: false, error: "attempt_mismatch" });
  });

  it("applies the same availability, holiday and conflict rules as online booking", async () => {
    const date = await f.day(4);
    // Taken online: staff cannot double-book it.
    const online = await book(f, await startOf(date, "09:00"), { phone: nextPhone() });
    expect(online.ok).toBe(true);
    expect(await staffBook({ startAt: await startOf(date, "09:00") })).toMatchObject({
      ok: false,
      error: "slot_unavailable",
    });
    // Outside working hours, and in the past.
    expect(await staffBook({ startAt: await startOf(date, "13:00") })).toMatchObject({
      error: "slot_unavailable",
    });
    expect(await staffBook({ startAt: await startOf(await f.day(-1), "09:00") })).toMatchObject({
      error: "slot_unavailable",
    });
    // A clinic-wide holiday closes the day for staff too.
    const holiday = await f.day(5);
    await pool.query(
      `insert into blocked_dates (doctor_id, start_date, end_date, kind, reason)
       values (null, $1, $1, 'holiday', $2)`,
      [holiday, `${f.tag} holiday`],
    );
    expect(await staffBook({ startAt: await startOf(holiday, "09:00") })).toMatchObject({
      error: "slot_unavailable",
    });
  });

  it("validates the source, status and consent", async () => {
    const startAt = await startOf(await f.day(6), "09:00");
    expect(await staffBook({ startAt, source: "web" })).toMatchObject({ field: "source" });
    expect(await staffBook({ startAt, status: "completed" })).toMatchObject({ field: "status" });
    expect(await staffBook({ startAt, consent: false })).toMatchObject({ field: "consent" });
    expect(await staffBook({ startAt, phone: "9876543210" })).toMatchObject({
      field: "patient_phone",
    });
  });

  it("lets staff book several family members on one number, unlike the public form", async () => {
    const phone = nextPhone();
    const date = await f.day(7);
    for (const time of ["09:00", "09:30", "10:00", "10:30"]) {
      expect((await staffBook({ startAt: await startOf(date, time), phone })).ok).toBe(true);
    }
  });

  it("keeps online booking unchanged: pending, source web, no appointment id exposed", async () => {
    const result = await book(f, await startOf(await f.day(8), "09:00"), { phone: nextPhone() });
    expect(result.ok).toBe(true);
    expect(result).not.toHaveProperty("id");
    const row = await one<{ status: string; source: string; source_meta: string }>(
      `select a.status, a.source, h.metadata ->> 'source' as source_meta
       from appointments a join appointment_status_history h on h.appointment_id = a.id
       where a.reference = $1`,
      [result.reference],
    );
    expect(row).toEqual({ status: "pending", source: "web", source_meta: "web" });
  });

  it("lets active staff read each other's names for the history, and nobody else", async () => {
    const asAdmin = await asRole(
      "authenticated",
      adminId,
      async (c) =>
        (await c.query(`select id from admin_profiles where id = $1`, [inactiveAdminId])).rows,
    );
    expect(asAdmin).toHaveLength(1);
    const asOutsider = await asRole(
      "authenticated",
      outsiderId,
      async (c) => (await c.query(`select id from admin_profiles`)).rows,
    );
    expect(asOutsider).toHaveLength(0);
  });
});
