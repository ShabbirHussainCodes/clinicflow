import { z } from "zod";

/**
 * Setup files for a NEW clinic's empty database: clinic details, services, doctors and their
 * initial schedule (see docs/CUSTOMIZE.md, "Setting up a real clinic"). They are a one-time import,
 * not a sync: after launch, staff change the schedule in the admin area.
 *
 * Shared by the `clinic:*` scripts and tests, so nothing here may depend on Next.js.
 */

/** Plain text only: markup is refused. */
const plain = (max: number) =>
  z
    .string()
    .trim()
    .min(1, "must not be empty")
    .max(max, `must be ${max} characters or fewer`)
    .refine((value) => !/<\s*[a-z/!?]/i.test(value), "must be plain text (no HTML tags)");

const optionalPlain = (max: number) => plain(max).nullable().default(null);

const slug = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "must be a lower-case slug such as general-consultation");

const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9][0-9 ()-]{6,24}$/, "must be a phone number such as +91 90000 00142");

const email = z.string().trim().email("must be an e-mail address");

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "must be a 24-hour time such as 09:30");
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "must be a date such as 2026-12-25");

/** Index = the database's weekday number (0 = Sunday). */
export const WEEKDAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;
export type WeekdayName = (typeof WEEKDAYS)[number];

const timeRange = z
  .tuple([clock, clock])
  .refine(([start, end]) => end > start, "must end after it starts");

const weekSchema = z
  .object(
    Object.fromEntries(
      WEEKDAYS.map((day) => [day, z.array(timeRange).max(4).default([])]),
    ) as Record<WeekdayName, z.ZodDefault<z.ZodArray<typeof timeRange>>>,
  )
  .strict();

export const clinicSetupSchema = z
  .object({
    name: plain(120).refine((value) => value.length >= 2, "must be at least 2 characters"),
    tagline: optionalPlain(160),
    description: optionalPlain(400),
    phone,
    email,
    address: z
      .object({
        line1: plain(120),
        line2: optionalPlain(120),
        city: plain(80),
        state: plain(80),
        postalCode: plain(20),
      })
      .strict(),
    timezone: z.string().min(3),
    bookingWindowDays: z.number().int().min(1).max(180),
    minNoticeMinutes: z.number().int().min(0).max(10080),
    maxActiveBookingsPerPhone: z.number().int().min(1).max(20),
  })
  .strict();

export const SERVICE_ICONS = [
  "stethoscope",
  "repeat",
  "baby",
  "syringe",
  "sparkles",
  "heart",
  "clipboard",
] as const;

export const servicesSetupSchema = z
  .array(
    z
      .object({
        slug,
        name: plain(120),
        description: plain(600),
        durationMinutes: z.number().int().min(5).max(240),
        icon: z.enum(SERVICE_ICONS).default("stethoscope"),
      })
      .strict(),
  )
  .min(1, "must list at least one service");

export const doctorsSetupSchema = z
  .array(
    z
      .object({
        slug,
        fullName: plain(120),
        qualification: plain(200),
        specialization: plain(120),
        experienceYears: z.number().int().min(0).max(70),
        bio: plain(800).nullable().default(null),
        languages: z.array(plain(40)).max(10).default([]),
        slotMinutes: z
          .number()
          .int()
          .min(5)
          .max(120)
          .refine((value) => value % 5 === 0, "must be a multiple of 5"),
        services: z.array(slug).min(1, "must offer at least one service"),
        active: z.boolean().default(true),
      })
      .strict(),
  )
  .min(1, "must list at least one doctor");

export const scheduleSetupSchema = z
  .object({
    weekly: z.record(slug, weekSchema),
    breaks: z
      .array(
        z
          .object({
            doctor: slug,
            weekday: z.enum(WEEKDAYS).nullable().default(null),
            time: timeRange,
            label: plain(80).default("Break"),
          })
          .strict(),
      )
      .default([]),
    closures: z
      .array(
        z
          .object({
            doctor: slug.nullable().default(null),
            startDate: isoDate,
            endDate: isoDate,
            kind: z.enum(["holiday", "unavailable"]),
            reason: z.string().max(200).default(""),
          })
          .strict()
          .refine(
            (value) => value.endDate >= value.startDate,
            "endDate must not be before startDate",
          ),
      )
      .default([]),
  })
  .strict();

export type ClinicSetup = z.output<typeof clinicSetupSchema>;
export type ServiceSetup = z.output<typeof servicesSetupSchema>[number];
export type DoctorSetup = z.output<typeof doctorsSetupSchema>[number];
export type ScheduleSetup = z.output<typeof scheduleSetupSchema>;

export interface ClinicSetupFiles {
  clinic: ClinicSetup;
  services: ServiceSetup[];
  doctors: DoctorSetup[];
  schedule: ScheduleSetup;
}
