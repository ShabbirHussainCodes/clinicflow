import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import type { z } from "zod";

import type { SiteContent } from "@/config/site";
import {
  WEEKDAYS,
  clinicSetupSchema,
  doctorsSetupSchema,
  scheduleSetupSchema,
  servicesSetupSchema,
  type ClinicSetupFiles,
} from "@/lib/clinic-setup/schema";

/**
 * Reads and checks a clinic setup folder (clinic.json, services.json, doctors.json,
 * schedule.json). Every error names the file and field, e.g. `doctors.json: [0].slotMinutes: ...`.
 */

export interface SetupResult {
  setup: ClinicSetupFiles | null;
  errors: string[];
}

function formatIssues(file: string, error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const where = issue.path
      .map((part) => (typeof part === "number" ? `[${part}]` : String(part)))
      .join(".")
      .replace(/\.\[/g, "[");
    return `${file}: ${where || "(file)"}: ${issue.message}`;
  });
}

function readFile<T extends z.ZodType>(
  dir: string,
  file: string,
  schema: T,
  errors: string[],
): z.output<T> | null {
  const full = path.join(dir, file);
  if (!existsSync(full)) {
    errors.push(`${file}: file is missing`);
    return null;
  }
  let value: unknown;
  try {
    value = JSON.parse(readFileSync(full, "utf8"));
  } catch (error) {
    errors.push(`${file}: not valid JSON (${(error as Error).message})`);
    return null;
  }
  const result = schema.safeParse(value);
  if (!result.success) {
    errors.push(...formatIssues(file, result.error));
    return null;
  }
  return result.data;
}

export function isValidTimeZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

function overlaps(ranges: [string, string][]): boolean {
  const sorted = [...ranges].sort((a, b) => a[0].localeCompare(b[0]));
  return sorted.some((range, index) => index > 0 && range[0] < sorted[index - 1]![1]);
}

/** Relationship checks that a schema alone cannot express. */
export function checkSetup(setup: ClinicSetupFiles): string[] {
  const errors: string[] = [];
  const { clinic, services, doctors, schedule } = setup;
  if (!isValidTimeZone(clinic.timezone)) {
    errors.push(`clinic.json: timezone: unknown time zone "${clinic.timezone}"`);
  }
  const serviceSlugs = new Set(services.map((service) => service.slug));
  const doctorSlugs = new Set(doctors.map((doctor) => doctor.slug));
  if (serviceSlugs.size !== services.length) errors.push("services.json: slugs must be unique");
  if (doctorSlugs.size !== doctors.length) errors.push("doctors.json: slugs must be unique");

  doctors.forEach((doctor, index) => {
    for (const service of doctor.services) {
      if (!serviceSlugs.has(service)) {
        errors.push(`doctors.json: [${index}].services: unknown service "${service}"`);
      }
    }
  });
  for (const service of services) {
    if (!doctors.some((d) => d.active && d.services.includes(service.slug))) {
      errors.push(
        `services.json: "${service.slug}" has no active doctor, so it could never be booked`,
      );
    }
  }
  for (const [doctor, week] of Object.entries(schedule.weekly)) {
    if (!doctorSlugs.has(doctor)) {
      errors.push(`schedule.json: weekly.${doctor}: unknown doctor`);
      continue;
    }
    for (const day of WEEKDAYS) {
      if (overlaps(week[day]))
        errors.push(`schedule.json: weekly.${doctor}.${day}: time ranges overlap`);
    }
  }
  for (const doctor of doctors) {
    const week = schedule.weekly[doctor.slug];
    if (doctor.active && (!week || WEEKDAYS.every((day) => week[day].length === 0))) {
      errors.push(`schedule.json: weekly.${doctor.slug}: an active doctor needs hours`);
    }
  }
  schedule.breaks.forEach((item, index) => {
    if (!doctorSlugs.has(item.doctor)) {
      errors.push(`schedule.json: breaks[${index}].doctor: unknown doctor "${item.doctor}"`);
    }
  });
  schedule.closures.forEach((item, index) => {
    if (item.doctor !== null && !doctorSlugs.has(item.doctor)) {
      errors.push(`schedule.json: closures[${index}].doctor: unknown doctor "${item.doctor}"`);
    }
  });
  return errors;
}

export function readClinicSetup(dir: string): SetupResult {
  const root = path.resolve(dir);
  if (!existsSync(root) || !statSync(root).isDirectory()) {
    return { setup: null, errors: [`${dir}: setup folder not found`] };
  }
  const errors: string[] = [];
  const clinic = readFile(root, "clinic.json", clinicSetupSchema, errors);
  const services = readFile(root, "services.json", servicesSetupSchema, errors);
  const doctors = readFile(root, "doctors.json", doctorsSetupSchema, errors);
  const schedule = readFile(root, "schedule.json", scheduleSetupSchema, errors);
  if (!clinic || !services || !doctors || !schedule) return { setup: null, errors };
  const setup = { clinic, services, doctors, schedule };
  errors.push(...checkSetup(setup));
  return { setup: errors.length === 0 ? setup : null, errors };
}

// ---------------------------------------------------------------------------
// Release check: demo or placeholder text that must not reach a real clinic's site
// ---------------------------------------------------------------------------

const RESIDUE: RegExp[] = [
  /sanjeevani/i,
  /\bsample\b/i,
  /\bfictional\b/i,
  /\bdemonstration\b/i,
  /\.example\b/i,
  /\+?91[ -]?90000[ -]?\d{5}/,
  /lorem ipsum/i,
  /localhost|127\.0\.0\.1/i,
  /\bTODO\b|\bTBD\b|\bplaceholder\b/i,
];

export function siteContentTexts(content: SiteContent): string[] {
  return [
    content.registration,
    content.hero.headline,
    content.hero.subheadline,
    content.about?.heading,
    ...(content.about?.paragraphs ?? []),
    ...(content.about?.facilities ?? []),
    ...content.testimonials.flatMap((item) => [item.quote, item.name, item.context]),
    content.testimonialsNote,
    content.confirmationNote,
    ...content.faqs.flatMap((item) => [item.question, item.answer]),
    content.cta.heading,
    content.cta.text,
    content.mapsUrl,
    ...content.social.map((item) => item.href),
  ].filter((value): value is string => typeof value === "string");
}

/** Open launch gates in the website wording and, if given, the setup files. */
export function releaseGates(content: SiteContent, setup: ClinicSetupFiles | null): string[] {
  const gates: string[] = [];
  if (content.testimonialsNote) {
    gates.push(
      "src/config/site.ts: testimonialsNote is set: publish only real, approved reviews and set it to null",
    );
  }
  const sources: [string, string[]][] = [["src/config/site.ts", siteContentTexts(content)]];
  if (setup) {
    const { clinic, services, doctors } = setup;
    sources.push([
      "setup files",
      [
        clinic.name,
        clinic.tagline ?? "",
        clinic.description ?? "",
        clinic.phone,
        clinic.email,
        clinic.address.line1,
        ...services.flatMap((s) => [s.name, s.description]),
        ...doctors.flatMap((d) => [d.fullName, d.bio ?? ""]),
      ],
    ]);
  }
  for (const [where, texts] of sources) {
    for (const text of texts) {
      const hit = RESIDUE.find((pattern) => pattern.test(text));
      if (hit)
        gates.push(`${where}: demo or placeholder text "${text.slice(0, 70)}" (matched ${hit})`);
    }
  }
  return gates;
}
