/**
 * Rebuilds the FICTIONAL demo bookings around today's date, so the staff area of a demo always
 * looks alive (about three weeks of history and a few weeks ahead).
 *
 *   npm run demo:refresh
 *
 * Safety: it runs only against the local Supabase database and only while the clinic in it is the
 * fictional demo clinic. It replaces every appointment (with its history, events and booking
 * attempts) and leaves clinic, doctors, services, schedules, staff accounts and holidays alone.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { Client } from "pg";

const LOCAL_URL = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const DEMO_CLINIC = "Sanjeevani Family Clinic";

async function main() {
  const url = process.env.DEMO_DATABASE_URL ?? LOCAL_URL;
  const host = new URL(url).hostname;
  if (host !== "127.0.0.1" && host !== "localhost") {
    throw new Error(`Refusing to touch ${host}: the demo refresh is for the local database only.`);
  }

  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    const { rows } = await client.query<{ name: string }>(
      "select name from public.clinics limit 1",
    );
    if (rows[0]?.name !== DEMO_CLINIC) {
      throw new Error(
        `The clinic here is "${rows[0]?.name ?? "missing"}", not the demo. Nothing was changed.`,
      );
    }
    // Everything from the demo-appointments block of the seed file to its end.
    const seed = readFileSync(path.join(process.cwd(), "supabase/seed.sql"), "utf8");
    const start = seed.indexOf("do $seed$");
    if (start < 0)
      throw new Error("supabase/seed.sql no longer contains the demo appointments block.");

    await client.query("begin");
    await client.query("delete from public.appointments");
    await client.query("delete from public.automation_events");
    await client.query(seed.slice(start));
    await client.query("commit");

    const { rows: counts } = await client.query<{ status: string; n: string }>(
      "select status, count(*) n from public.appointments group by 1 order by 1",
    );
    console.log("Demo bookings rebuilt around today:");
    for (const row of counts) console.log(`  ${row.status}: ${row.n}`);
  } catch (error) {
    await client.query("rollback").catch(() => undefined);
    throw error;
  } finally {
    await client.end();
  }
}

void main().catch((error: unknown) => {
  console.error(`Error: ${(error as Error).message}`);
  process.exit(1);
});
