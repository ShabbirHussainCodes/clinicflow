import { execFile } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { InitRefusedError, initializeClinic, inspectTarget } from "@/lib/clinic-setup/init";
import type { ClinicSetupFiles } from "@/lib/clinic-setup/schema";
import { readClinicSetup } from "@/lib/clinic-setup/validate";

import { DATABASE_URL, dbAvailable } from "./helpers";

const run = promisify(execFile);
const available = await dbAvailable();

/**
 * `clinic:init` against a SCRATCH database created inside the local Postgres container for this
 * test and dropped afterwards. The demo database is never touched: every statement below runs on
 * `clinicflow_init_test`, whose name is fixed here.
 */
const SCRATCH = "clinicflow_init_test";
const adminUrl = DATABASE_URL;
const scratchUrl = (() => {
  const url = new URL(DATABASE_URL);
  url.pathname = `/${SCRATCH}`;
  return url.toString();
})();
const target = (() => {
  const url = new URL(scratchUrl);
  return `${url.hostname}:${url.port || "5432"}/${SCRATCH}`;
})();

const root = process.cwd();
const fixture = path.join(root, "fixtures/clinic-setup");

async function withAdmin<T>(fn: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ connectionString: adminUrl });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

async function dropScratch() {
  await withAdmin((client) => client.query(`drop database if exists ${SCRATCH} with (force)`));
}

function setupFromFixture(): ClinicSetupFiles {
  const result = readClinicSetup(fixture);
  if (!result.setup) throw new Error(result.errors.join("; "));
  return result.setup;
}

async function counts(client: Client) {
  const { rows } = await client.query<Record<string, number>>(
    `select (select count(*)::int from clinics) as clinics,
            (select count(*)::int from services) as services,
            (select count(*)::int from doctors) as doctors,
            (select count(*)::int from doctor_services) as doctor_services,
            (select count(*)::int from doctor_availability) as availability,
            (select count(*)::int from doctor_breaks) as breaks,
            (select count(*)::int from blocked_dates) as closures`,
  );
  return rows[0];
}

const cli = (args: string[], env: Record<string, string> = {}) =>
  run("npx", ["tsx", "scripts/clinic.ts", ...args], {
    cwd: root,
    env: { ...process.env, CLINIC_DATABASE_URL: scratchUrl, ...env },
  }).then(
    (out) => ({ code: 0, out: out.stdout + out.stderr }),
    (error: { code: number; stdout: string; stderr: string }) => ({
      code: error.code,
      out: error.stdout + error.stderr,
    }),
  );

describe.skipIf(!available)("clinic:init on a scratch database", () => {
  let db: Client;

  beforeAll(async () => {
    await dropScratch();
    await withAdmin((client) => client.query(`create database ${SCRATCH}`));
    db = new Client({ connectionString: scratchUrl });
    await db.connect();
  });

  afterAll(async () => {
    await db?.end();
    await dropScratch();
  });

  it("refuses an unmigrated database", async () => {
    const inspection = await inspectTarget(db);
    expect(inspection.missing).toContain("public.clinics");
    await expect(initializeClinic(db, setupFromFixture())).rejects.toThrow(/not migrated/);
  });

  it("applies every migration to the scratch database", async () => {
    // Minimal stand-ins for what Supabase Auth provides in a real project.
    await db.query(`
      create schema if not exists auth;
      create table if not exists auth.users (id uuid primary key);
      create or replace function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      create schema if not exists extensions;
    `);
    const dir = path.join(root, "supabase/migrations");
    for (const file of readdirSync(dir)
      .filter((name) => name.endsWith(".sql"))
      .sort()) {
      await db.query(readFileSync(path.join(dir, file), "utf8"));
    }
    expect(await inspectTarget(db)).toEqual({ missing: [], populated: [] });
  });

  it("plans without writing and never prints the connection secret", async () => {
    const result = await cli(["plan", "--dir", fixture, "--expect", target]);
    expect(result.code).toBe(0);
    expect(result.out).toContain(`Target database: ${target}`);
    expect(result.out).toMatch(/doctors: 1/);
    expect(result.out).toContain("Ready to initialise.");
    expect(result.out).not.toContain("postgres:postgres");
    expect(await counts(db)).toMatchObject({ clinics: 0, doctors: 0 });
  });

  it("refuses to run when --expect names another database", async () => {
    const result = await cli([
      "init",
      "--dir",
      fixture,
      "--environment",
      "local",
      "--expect",
      target.replace(SCRATCH, "postgres"),
    ]);
    expect(result.code).toBe(1);
    expect(result.out).toMatch(/Nothing was done/);
    expect(await counts(db)).toMatchObject({ clinics: 0 });
  });

  it("rolls back completely when an insert fails part way", async () => {
    const setup = setupFromFixture();
    // Bypass validation on purpose: overlapping hours are rejected by a database constraint
    // only after the clinic, services and doctor rows were already inserted.
    const broken: ClinicSetupFiles = {
      ...setup,
      schedule: {
        ...setup.schedule,
        weekly: {
          "dr-asha-kulkarni": {
            ...setup.schedule.weekly["dr-asha-kulkarni"]!,
            monday: [
              ["09:00", "12:00"],
              ["11:00", "13:00"],
            ],
          },
        },
      },
    };
    await expect(initializeClinic(db, broken)).rejects.toThrow();
    expect(await counts(db)).toEqual({
      clinics: 0,
      services: 0,
      doctors: 0,
      doctor_services: 0,
      availability: 0,
      breaks: 0,
      closures: 0,
    });
  });

  it("initialises an empty migrated database through the command", async () => {
    const result = await cli([
      "init",
      "--dir",
      fixture,
      "--environment",
      "local",
      "--expect",
      target,
    ]);
    expect(result.code).toBe(0);
    expect(result.out).toMatch(/Initialised:/);
    expect(await counts(db)).toEqual({
      clinics: 1,
      services: 2,
      doctors: 1,
      doctor_services: 2,
      availability: 10,
      breaks: 1,
      closures: 1,
    });

    // The imported clinic works with the real booking engine and public functions.
    const { rows: dates } = await db.query<{ n: number }>(
      `select count(*)::int as n from public.get_available_dates(
         (select id from doctors where slug = 'dr-asha-kulkarni'),
         (select id from services where slug = 'child-consultation'),
         ((now() at time zone 'Asia/Kolkata')::date + 1),
         ((now() at time zone 'Asia/Kolkata')::date + 14))`,
    );
    expect(dates[0]!.n).toBeGreaterThan(5);
    const { rows: clinic } = await db.query(
      `select name, timezone, booking_window_days from clinics`,
    );
    expect(clinic[0]).toEqual({
      name: "Little Steps Children's Clinic",
      timezone: "Asia/Kolkata",
      booking_window_days: 21,
    });
  });

  it("refuses a second run and changes nothing", async () => {
    const before = await counts(db);
    await expect(initializeClinic(db, setupFromFixture())).rejects.toBeInstanceOf(InitRefusedError);
    const result = await cli([
      "init",
      "--dir",
      fixture,
      "--environment",
      "local",
      "--expect",
      target,
    ]);
    expect(result.code).toBe(4);
    expect(result.out).toMatch(/Already initialised/);
    expect(await counts(db)).toEqual(before);
  });

  it("requires an explicit confirmation for production", async () => {
    const result = await cli([
      "init",
      "--dir",
      fixture,
      "--environment",
      "production",
      "--expect",
      target,
    ]);
    expect(result.code).toBe(1);
    expect(result.out).toMatch(/--confirm-production/);
  });
});
