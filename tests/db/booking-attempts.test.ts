import { randomUUID } from "node:crypto";

import type { PoolClient } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  asRole,
  book,
  createFixture,
  dbAvailable,
  destroyFixture,
  nextPhone,
  one,
  pool,
  startOf,
  type Fixture,
} from "./helpers";

const available = await dbAvailable();

interface AttemptResult {
  ok: boolean;
  reference?: string;
  replayed?: boolean;
  error?: string;
  field?: string;
}

interface Details {
  name?: string;
  phone?: string;
  email?: string | null;
  age?: string | null;
  reason?: string | null;
  serviceId?: string;
}

/**
 * Idempotent booking attempts (migration 20261127130000_booking_attempts.sql): a lost response can
 * be retried with the same attempt ID without ever creating a second appointment.
 */
describe.skipIf(!available)("booking attempts", () => {
  let f: Fixture;

  beforeAll(async () => {
    f = await createFixture();
  });
  afterAll(async () => {
    await destroyFixture(f);
    await pool.end();
  });

  async function attempt(
    attemptId: string,
    startAt: string,
    details: Details & { phone: string },
    client: Pick<PoolClient, "query"> = pool,
  ): Promise<AttemptResult> {
    const result = await client.query(
      `select public.book_appointment_attempt($1, $2, $3, $4::timestamptz, $5, $6, $7, $8, $9, true) as r`,
      [
        attemptId,
        f.doctorId,
        details.serviceId ?? f.serviceId,
        startAt,
        details.name ?? `DBTEST ${f.tag}`,
        details.phone,
        details.email ?? null,
        details.age ?? null,
        details.reason ?? null,
      ],
    );
    return result.rows[0].r as AttemptResult;
  }

  async function recover(attemptId: string, client: Pick<PoolClient, "query"> = pool) {
    return (await client.query(`select public.recover_booking_attempt($1) as r`, [attemptId]))
      .rows[0].r as { status: string; reference?: string };
  }

  async function mappings(attemptId: string): Promise<number> {
    return (
      await one<{ n: number }>(
        `select count(*)::int as n from app_private.booking_attempts
         where attempt_hash = app_private.booking_attempt_hash($1)`,
        [attemptId],
      )
    ).n;
  }

  async function sideEffects(reference: string) {
    return one<{ appointments: number; history: number; created: number }>(
      `select
         (select count(*)::int from appointments where reference = $1) as appointments,
         (select count(*)::int from appointment_status_history h
            join appointments a on a.id = h.appointment_id where a.reference = $1) as history,
         (select count(*)::int from automation_events
            where event_type = 'appointment.created'
              and payload #>> '{data,appointment,reference}' = $1) as created`,
      [reference],
    );
  }

  it("returns the original reference when the same attempt is sent again", async () => {
    const id = randomUUID();
    const phone = nextPhone();
    const start = await startOf(await f.day(3), "09:00");
    const first = await attempt(id, start, { phone, email: "Priya@Example.com" });
    expect(first).toMatchObject({ ok: true, replayed: false });

    // The slot is now occupied by this very appointment: replay must still succeed.
    const again = await attempt(id, start, { phone, email: "Priya@Example.com" });
    expect(again).toEqual({ ok: true, reference: first.reference, replayed: true });
    expect(await sideEffects(first.reference!)).toEqual({
      appointments: 1,
      history: 1,
      created: 1,
    });
    expect(await recover(id)).toEqual({ status: "found", reference: first.reference });
  });

  it("treats an equivalent normalised request as the same attempt", async () => {
    const id = randomUUID();
    const phone = nextPhone();
    const start = await startOf(await f.day(3), "09:30");
    const first = await attempt(id, start, {
      phone,
      name: "DBTEST Asha Rao",
      email: "asha@example.com",
      reason: "Follow up",
    });
    const again = await attempt(id, start, {
      phone: ` ${phone} `,
      name: "  DBTEST   Asha  Rao ",
      email: " ASHA@example.com ",
      reason: "  Follow   up ",
    });
    expect(again).toEqual({ ok: true, reference: first.reference, replayed: true });
  });

  it("creates exactly one appointment, history entry and event under concurrent retries", async () => {
    const id = randomUUID();
    const phone = nextPhone();
    const start = await startOf(await f.day(4), "09:00");
    const results = await Promise.all(
      Array.from({ length: 20 }, () => attempt(id, start, { phone, name: "DBTEST Racer" })),
    );
    expect(results.every((result) => result.ok)).toBe(true);
    const references = new Set(results.map((result) => result.reference));
    expect(references.size).toBe(1);
    expect(results.filter((result) => result.replayed === false)).toHaveLength(1);
    expect(await sideEffects([...references][0]!)).toEqual({
      appointments: 1,
      history: 1,
      created: 1,
    });
    expect(await mappings(id)).toBe(1);
  });

  it("rejects reuse of an attempt ID with different details and books nothing", async () => {
    const id = randomUUID();
    const phone = nextPhone();
    const start = await startOf(await f.day(5), "09:00");
    const first = await attempt(id, start, { phone });
    expect(first.ok).toBe(true);

    const otherTime = await startOf(await f.day(5), "10:00");
    expect(await attempt(id, otherTime, { phone })).toEqual({
      ok: false,
      error: "attempt_mismatch",
    });
    expect(await attempt(id, start, { phone: nextPhone() })).toEqual({
      ok: false,
      error: "attempt_mismatch",
    });
    const count = await one<{ n: number }>(
      `select count(*)::int as n from appointments where doctor_id = $1 and start_at = $2::timestamptz`,
      [f.doctorId, otherTime],
    );
    expect(count.n).toBe(0);
  });

  it("keeps overlap protection and the phone cap for different attempts", async () => {
    const phone = nextPhone();
    const date = await f.day(6);
    const taken = await startOf(date, "09:00");
    expect((await attempt(randomUUID(), taken, { phone })).ok).toBe(true);
    // Another attempt (and a direct legacy call) cannot take the same slot.
    expect(await attempt(randomUUID(), taken, { phone: nextPhone() })).toEqual({
      ok: false,
      error: "slot_unavailable",
    });
    expect((await book(f, taken)).error).toBe("slot_unavailable");

    expect((await attempt(randomUUID(), await startOf(date, "09:30"), { phone })).ok).toBe(true);
    expect((await attempt(randomUUID(), await startOf(date, "10:00"), { phone })).ok).toBe(true);
    expect(await attempt(randomUUID(), await startOf(date, "10:30"), { phone })).toEqual({
      ok: false,
      error: "too_many_bookings",
    });
  });

  it("stores no mapping for a failed booking, so a retry is evaluated again", async () => {
    const id = randomUUID();
    const phone = nextPhone();
    const start = await startOf(await f.day(7), "09:00");
    expect((await book(f, start)).ok).toBe(true); // someone else holds the slot
    expect(await attempt(id, start, { phone })).toEqual({ ok: false, error: "slot_unavailable" });
    expect(await mappings(id)).toBe(0);
    expect(await recover(id)).toEqual({ status: "not_found" });

    // Invalid input is refused before anything is written, too.
    const invalid = randomUUID();
    expect(await attempt(invalid, start, { phone: "12345" })).toMatchObject({
      ok: false,
      error: "invalid_input",
      field: "patient_phone",
    });
    expect(await mappings(invalid)).toBe(0);
  });

  it("leaves no mapping when the surrounding transaction rolls back", async () => {
    const id = randomUUID();
    const phone = nextPhone();
    const start = await startOf(await f.day(8), "09:00");
    const client = await pool.connect();
    try {
      await client.query("begin");
      expect((await attempt(id, start, { phone }, client)).ok).toBe(true);
      await client.query("rollback");
    } finally {
      client.release();
    }
    expect(await mappings(id)).toBe(0);
    expect(await recover(id)).toEqual({ status: "not_found" });
    // The same ID can then book for real.
    expect((await attempt(id, start, { phone })).replayed).toBe(false);
  });

  it("waits for an in-flight booking before answering a recovery check", async () => {
    const id = randomUUID();
    const phone = nextPhone();
    const start = await startOf(await f.day(8), "10:00");
    const writer = await pool.connect();
    const reader = await pool.connect();
    let pending: Promise<{ status: string; reference?: string }> | undefined;
    try {
      await writer.query("begin");
      const booked = await attempt(id, start, { phone }, writer);
      expect(booked.ok).toBe(true);
      const {
        rows: [backend],
      } = await reader.query("select pg_backend_pid() as pid");
      pending = recover(id, reader);
      await expect
        .poll(
          async () =>
            (
              await one<{ waiting: boolean }>(
                "select wait_event = 'advisory' as waiting from pg_stat_activity where pid = $1",
                [backend.pid],
              )
            ).waiting,
        )
        .toBe(true);
      await writer.query("commit");
      expect(await pending).toEqual({ status: "found", reference: booked.reference });
    } finally {
      await writer.query("rollback");
      await pending?.catch(() => undefined);
      writer.release();
      reader.release();
    }
  });

  it("answers 'expired' for an old attempt instead of reporting a failed booking", async () => {
    const id = randomUUID();
    const phone = nextPhone();
    const start = await startOf(await f.day(9), "09:00");
    const first = await attempt(id, start, { phone });
    expect(first.ok).toBe(true);
    await pool.query(
      `update app_private.booking_attempts
          set created_at = now() - interval '25 hours', expires_at = now() - interval '1 hour'
        where attempt_hash = app_private.booking_attempt_hash($1)`,
      [id],
    );
    expect(await attempt(id, start, { phone })).toEqual({ ok: false, error: "attempt_expired" });
    expect(await recover(id)).toEqual({ status: "expired" });
    expect((await sideEffects(first.reference!)).appointments).toBe(1);
  });

  it("stores only a digest of the attempt ID", async () => {
    const id = randomUUID();
    const start = await startOf(await f.day(9), "10:00");
    expect((await attempt(id, start, { phone: nextPhone() })).ok).toBe(true);
    const row = await one<{ hash: string; plain: boolean }>(
      `select encode(attempt_hash, 'hex') as hash,
              position(convert_to($1::text, 'UTF8') in attempt_hash) > 0 as plain
         from app_private.booking_attempts where attempt_hash = app_private.booking_attempt_hash($1::uuid)`,
      [id],
    );
    expect(row.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.plain).toBe(false);
  });

  it("lets visitors call the attempt functions but never read the mapping table", async () => {
    const id = randomUUID();
    const start = await startOf(await f.day(10), "09:00");
    const result = await asRole("anon", null, (client) =>
      attempt(id, start, { phone: nextPhone() }, client),
    );
    expect(result.ok).toBe(true);
    expect(await asRole("anon", null, (client) => recover(id, client))).toEqual({
      status: "found",
      reference: result.reference,
    });
    for (const role of ["anon", "authenticated"] as const) {
      await expect(
        asRole(role, null, (client) => client.query("select * from app_private.booking_attempts")),
      ).rejects.toMatchObject({ code: "42501" });
    }
  });

  it("refuses a missing attempt ID", async () => {
    const start = await startOf(await f.day(10), "10:00");
    const result = await pool.query(
      `select public.book_appointment_attempt(null, $1, $2, $3::timestamptz, 'DBTEST X', $4, null, null, null, true) as r`,
      [f.doctorId, f.serviceId, start, nextPhone()],
    );
    expect(result.rows[0].r).toEqual({ ok: false, error: "invalid_input", field: "attempt" });
  });
});
