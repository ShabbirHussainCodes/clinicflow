/**
 * Tools for handing the site over to a real clinic. See docs/CUSTOMIZE.md.
 *
 *   npm run clinic:check-release [-- --dir <setup folder>]
 *   npm run clinic:plan -- --dir <setup folder> --expect <host:port/database>
 *   npm run clinic:init -- --dir <setup folder> --expect <host:port/database> --environment <local|preview|production>
 *                         [--database-url-env NAME] [--confirm-production]
 *
 * The connection string is read from the environment variable named by --database-url-env
 * (default CLINIC_DATABASE_URL); it is never accepted on the command line and never printed.
 * --expect must name the same host, port and database, so nothing runs against a database you did
 * not intend. Initialisation only works on an EMPTY, migrated database.
 */
import path from "node:path";

import { Client } from "pg";

import { siteContent } from "../src/config/site";
import {
  InitRefusedError,
  countSetup,
  initializeClinic,
  inspectTarget,
} from "../src/lib/clinic-setup/init";
import { readClinicSetup, releaseGates } from "../src/lib/clinic-setup/validate";

type Command = "check-release" | "plan" | "init";

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}
const flag = (name: string) => process.argv.includes(`--${name}`);

function fail(message: string, code = 1): never {
  console.error(`Error: ${message}`);
  process.exit(code);
}

function printList(title: string, items: string[]) {
  if (items.length === 0) return;
  console.log(`\n${title}`);
  for (const item of items) console.log(`  - ${item}`);
}

/** "host:port/database" of a connection string, without user name or password. */
function describeTarget(url: string): string {
  const parsed = new URL(url);
  return `${parsed.hostname}:${parsed.port || "5432"}/${decodeURIComponent(parsed.pathname.slice(1))}`;
}

function connectionFromEnv(): { url: string; target: string } {
  const variable = arg("database-url-env") ?? "CLINIC_DATABASE_URL";
  const url = process.env[variable];
  if (!url) fail(`set ${variable} to the target database connection string (it is not printed).`);
  let target: string;
  try {
    target = describeTarget(url);
  } catch {
    fail(`${variable} is not a valid connection string.`);
  }
  const expected = arg("expect");
  if (!expected) fail(`pass --expect ${target} to confirm the target database.`);
  if (expected !== target) {
    fail(`the connection points to ${target}, but --expect says ${expected}. Nothing was done.`);
  }
  return { url, target };
}

function loadSetup(required: boolean) {
  const dir = arg("dir");
  if (!dir) {
    if (required)
      fail("pass --dir <folder> with clinic.json, services.json, doctors.json and schedule.json.");
    return null;
  }
  console.log(`Setup folder: ${path.relative(process.cwd(), path.resolve(dir)) || "."}`);
  const { setup, errors } = readClinicSetup(dir);
  if (!setup) {
    printList("Errors:", errors);
    fail(`${errors.length} problem(s) found. Nothing was changed.`);
  }
  return setup;
}

async function main() {
  const command = process.argv[2] as Command | undefined;
  if (!command || !["check-release", "plan", "init"].includes(command)) {
    fail("usage: tsx scripts/clinic.ts <check-release|plan|init> [options]");
  }

  if (command === "check-release") {
    const setup = loadSetup(false);
    const gates = releaseGates(siteContent, setup);
    if (gates.length > 0) {
      printList("Open launch gates (fix or confirm each one with the clinic):", gates);
      fail(`${gates.length} launch gate(s) open.`, 2);
    }
    console.log(
      "\nNo demo or placeholder text found. Also check the live database rows and set SHOW_DEMO_NOTICE=false.",
    );
    return;
  }

  const setup = loadSetup(true)!;
  const counts = countSetup(setup);
  const { url, target } = connectionFromEnv();
  const environment = arg("environment");
  if (command === "init") {
    if (!environment || !["local", "preview", "production"].includes(environment)) {
      fail("pass --environment local, preview or production.");
    }
    if (environment === "production" && !flag("confirm-production")) {
      fail("initialising a production database also needs --confirm-production.");
    }
  }

  console.log(`Target database: ${target}${environment ? ` (environment: ${environment})` : ""}`);
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    if (command === "plan") {
      const inspection = await inspectTarget(client);
      printList("Missing (apply the migrations first):", inspection.missing);
      printList(
        "Already holds data (initialisation will be refused):",
        inspection.populated.map((item) => `${item.table}: ${item.rows} row(s)`),
      );
      console.log("\nWould create:");
      for (const [key, value] of Object.entries(counts)) console.log(`  ${key}: ${value}`);
      const ready = inspection.missing.length === 0 && inspection.populated.length === 0;
      console.log(ready ? "\nReady to initialise." : "\nNot ready: see above.");
      if (!ready) process.exitCode = 3;
      return;
    }

    const created = await initializeClinic(client, setup);
    console.log("\nInitialised:");
    for (const [key, value] of Object.entries(created)) console.log(`  ${key}: ${value}`);
    console.log("\nNext: create staff accounts with npm run admin:create (a separate step).");
  } catch (error) {
    if (error instanceof InitRefusedError) fail(error.message, 4);
    fail(`initialisation failed and was rolled back: ${(error as Error).message}`);
  } finally {
    await client.end();
  }
}

void main();
