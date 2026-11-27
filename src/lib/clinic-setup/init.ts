import type { ClientBase } from "pg";

import { WEEKDAYS, type ClinicSetupFiles } from "@/lib/clinic-setup/schema";

/**
 * One-time import of validated clinic setup files into an EMPTY, migrated database.
 *
 * It refuses a populated database (a second run reports "already initialised" and changes
 * nothing), writes everything in one transaction (a failure leaves no partial clinic) and never
 * imports appointments, history, automation payloads or staff accounts. After launch the clinic's
 * staff own the schedule; re-running this is not an update mechanism.
 */

export interface SetupCounts {
  clinics: number;
  services: number;
  doctors: number;
  doctorServices: number;
  weeklyWindows: number;
  breaks: number;
  closures: number;
}

export function countSetup(setup: ClinicSetupFiles): SetupCounts {
  return {
    clinics: 1,
    services: setup.services.length,
    doctors: setup.doctors.length,
    doctorServices: setup.doctors.reduce((total, doctor) => total + doctor.services.length, 0),
    weeklyWindows: Object.values(setup.schedule.weekly).reduce(
      (total, week) => total + WEEKDAYS.reduce((sum, day) => sum + week[day].length, 0),
      0,
    ),
    breaks: setup.schedule.breaks.length,
    closures: setup.schedule.closures.length,
  };
}

const REQUIRED_OBJECTS = [
  "public.clinics",
  "public.services",
  "public.doctors",
  "public.doctor_services",
  "public.doctor_availability",
  "public.doctor_breaks",
  "public.blocked_dates",
  "public.appointments",
  "app_private.booking_attempts",
] as const;

const REQUIRED_FUNCTIONS = [
  "public.book_appointment_attempt",
  "public.get_public_closures",
] as const;

/** Tables that must be empty before an initial import. */
const OPERATIONAL_TABLES = [
  "clinics",
  "services",
  "doctors",
  "doctor_services",
  "doctor_availability",
  "doctor_breaks",
  "blocked_dates",
  "appointments",
] as const;

export interface TargetInspection {
  /** Schema objects the migrations should have created but which are absent. */
  missing: string[];
  /** Operational tables that already hold rows. */
  populated: { table: string; rows: number }[];
}

export async function inspectTarget(client: ClientBase): Promise<TargetInspection> {
  const missing: string[] = [];
  for (const name of REQUIRED_OBJECTS) {
    const { rows } = await client.query<{ found: string | null }>(
      "select to_regclass($1)::text as found",
      [name],
    );
    if (!rows[0]?.found) missing.push(name);
  }
  for (const name of REQUIRED_FUNCTIONS) {
    const { rows } = await client.query<{ found: string | null }>(
      "select to_regproc($1)::text as found",
      [name],
    );
    if (!rows[0]?.found) missing.push(`${name}()`);
  }
  const populated: { table: string; rows: number }[] = [];
  if (missing.length === 0) {
    for (const table of OPERATIONAL_TABLES) {
      const { rows } = await client.query<{ n: number }>(
        `select count(*)::int as n from public.${table}`,
      );
      if ((rows[0]?.n ?? 0) > 0) populated.push({ table, rows: rows[0]!.n });
    }
  }
  return { missing, populated };
}

export class InitRefusedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InitRefusedError";
  }
}

const weekdayNumber = (day: (typeof WEEKDAYS)[number]) => WEEKDAYS.indexOf(day);

/**
 * Imports the setup inside one transaction. `client` must be a dedicated connection that is not
 * already inside a transaction.
 */
export async function initializeClinic(
  client: ClientBase,
  setup: ClinicSetupFiles,
): Promise<SetupCounts> {
  await client.query("begin");
  try {
    const schema = await inspectTarget(client);
    if (schema.missing.length > 0) {
      throw new InitRefusedError(
        `The target database is not migrated (missing: ${schema.missing.join(", ")}). Apply the migrations first.`,
      );
    }
    // Serialise concurrent initialisers; a second one waits and then sees a populated database.
    await client.query("lock table public.clinics in exclusive mode");
    const inspection = await inspectTarget(client);
    if (inspection.populated.length > 0) {
      const already = inspection.populated.some((item) => item.table === "clinics");
      throw new InitRefusedError(
        already
          ? "Already initialised: the target already has a clinic. Nothing was changed."
          : `The target is not empty (${inspection.populated.map((p) => `${p.table}: ${p.rows}`).join(", ")}). Nothing was changed.`,
      );
    }

    const { clinic } = setup;
    await client.query(
      `insert into public.clinics (
         name, tagline, description, phone, email, address_line1, address_line2, city, state,
         postal_code, timezone, booking_window_days, min_notice_minutes, max_active_bookings_per_phone
       ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
      [
        clinic.name,
        clinic.tagline,
        clinic.description,
        clinic.phone,
        clinic.email,
        clinic.address.line1,
        clinic.address.line2,
        clinic.address.city,
        clinic.address.state,
        clinic.address.postalCode,
        clinic.timezone,
        clinic.bookingWindowDays,
        clinic.minNoticeMinutes,
        clinic.maxActiveBookingsPerPhone,
      ],
    );

    const serviceIds = new Map<string, string>();
    for (const [index, service] of setup.services.entries()) {
      const { rows } = await client.query<{ id: string }>(
        `insert into public.services (slug, name, description, duration_minutes, icon, display_order)
         values ($1, $2, $3, $4, $5, $6) returning id`,
        [
          service.slug,
          service.name,
          service.description,
          service.durationMinutes,
          service.icon,
          index + 1,
        ],
      );
      serviceIds.set(service.slug, rows[0]!.id);
    }

    const doctorIds = new Map<string, string>();
    for (const [index, doctor] of setup.doctors.entries()) {
      const { rows } = await client.query<{ id: string }>(
        `insert into public.doctors (
           slug, full_name, qualification, specialization, experience_years, bio, languages,
           slot_minutes, is_active, display_order
         ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) returning id`,
        [
          doctor.slug,
          doctor.fullName,
          doctor.qualification,
          doctor.specialization,
          doctor.experienceYears,
          doctor.bio ?? "",
          doctor.languages,
          doctor.slotMinutes,
          doctor.active,
          index + 1,
        ],
      );
      doctorIds.set(doctor.slug, rows[0]!.id);
      for (const service of doctor.services) {
        await client.query(
          "insert into public.doctor_services (doctor_id, service_id) values ($1, $2)",
          [rows[0]!.id, serviceIds.get(service)],
        );
      }
    }

    for (const [slug, week] of Object.entries(setup.schedule.weekly)) {
      for (const day of WEEKDAYS) {
        for (const [start, end] of week[day]) {
          await client.query(
            `insert into public.doctor_availability (doctor_id, weekday, start_time, end_time)
             values ($1, $2, $3, $4)`,
            [doctorIds.get(slug), weekdayNumber(day), start, end],
          );
        }
      }
    }

    for (const item of setup.schedule.breaks) {
      await client.query(
        `insert into public.doctor_breaks (doctor_id, weekday, start_time, end_time, label)
         values ($1, $2, $3, $4, $5)`,
        [
          doctorIds.get(item.doctor),
          item.weekday === null ? null : weekdayNumber(item.weekday),
          item.time[0],
          item.time[1],
          item.label,
        ],
      );
    }

    for (const item of setup.schedule.closures) {
      await client.query(
        `insert into public.blocked_dates (doctor_id, start_date, end_date, kind, reason)
         values ($1, $2, $3, $4, $5)`,
        [
          item.doctor === null ? null : doctorIds.get(item.doctor),
          item.startDate,
          item.endDate,
          item.kind,
          item.reason,
        ],
      );
    }

    await client.query("commit");
    return countSetup(setup);
  } catch (error) {
    await client.query("rollback");
    throw error;
  }
}
