import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { siteContent } from "@/config/site";
import { readClinicSetup, releaseGates } from "@/lib/clinic-setup/validate";

const EXAMPLE = path.join(process.cwd(), "fixtures/clinic-setup");
const temps: string[] = [];

/** Copies the example setup to a temporary folder and changes one file. */
function variant(file: string, change: (value: unknown) => unknown): string {
  const dir = mkdtempSync(path.join(tmpdir(), "clinic-setup-"));
  temps.push(dir);
  cpSync(EXAMPLE, dir, { recursive: true });
  const full = path.join(dir, file);
  writeFileSync(full, JSON.stringify(change(JSON.parse(readFileSync(full, "utf8")))));
  return dir;
}

afterEach(() => {
  for (const dir of temps.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("clinic setup files", () => {
  it("accepts the fictional one-doctor example", () => {
    const result = readClinicSetup(EXAMPLE);
    expect(result.errors).toEqual([]);
    expect(result.setup?.doctors).toHaveLength(1);
  });

  it("names the file and field of every problem", () => {
    const dir = variant("clinic.json", (clinic) => ({
      ...(clinic as object),
      phone: "call us",
      bookingWindowDays: 0,
    }));
    const { setup, errors } = readClinicSetup(dir);
    expect(setup).toBeNull();
    expect(errors).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^clinic\.json: phone: must be a phone number/),
        expect.stringMatching(/^clinic\.json: bookingWindowDays:/),
      ]),
    );
  });

  it("rejects HTML, unknown time zones and a missing file", () => {
    const html = readClinicSetup(
      variant("services.json", (services) =>
        (services as Record<string, unknown>[]).map((s, i) =>
          i === 0 ? { ...s, description: "<script>x</script>" } : s,
        ),
      ),
    );
    expect(html.errors.join("\n")).toMatch(
      /services\.json: \[0\]\.description: must be plain text/,
    );

    const zone = readClinicSetup(
      variant("clinic.json", (clinic) => ({ ...(clinic as object), timezone: "Mars/Base" })),
    );
    expect(zone.errors).toContain('clinic.json: timezone: unknown time zone "Mars/Base"');

    const dir = variant("clinic.json", (clinic) => clinic);
    rmSync(path.join(dir, "schedule.json"));
    expect(readClinicSetup(dir).errors).toContain("schedule.json: file is missing");
  });

  it("checks relationships before any database work", () => {
    const unknownService = readClinicSetup(
      variant("doctors.json", (doctors) =>
        (doctors as Record<string, unknown>[]).map((d) => ({
          ...d,
          services: ["child-consultation", "x-ray"],
        })),
      ),
    );
    expect(unknownService.errors).toContain('doctors.json: [0].services: unknown service "x-ray"');

    const overlap = readClinicSetup(
      variant("schedule.json", (schedule) => {
        const value = schedule as { weekly: Record<string, Record<string, unknown>> };
        value.weekly["dr-asha-kulkarni"]!.monday = [
          ["09:00", "12:00"],
          ["11:00", "13:00"],
        ];
        return value;
      }),
    );
    expect(overlap.errors).toContain(
      "schedule.json: weekly.dr-asha-kulkarni.monday: time ranges overlap",
    );

    const noHours = readClinicSetup(
      variant("schedule.json", (schedule) => ({ ...(schedule as object), weekly: {} })),
    );
    expect(noHours.errors).toContain(
      "schedule.json: weekly.dr-asha-kulkarni: an active doctor needs hours",
    );
  });
});

describe("release check", () => {
  it("flags the starter's demo wording and the example's fictional data", () => {
    const gates = releaseGates(siteContent, readClinicSetup(EXAMPLE).setup);
    const text = gates.join("\n");
    expect(text).toMatch(/Registration no\. 0000 \(sample\)/);
    expect(text).toMatch(/setup files: .*\.example/);
  });

  it("refuses a testimonials note (demo reviews must never go live)", () => {
    const gates = releaseGates(
      { ...siteContent, testimonialsNote: "Sample testimonials for this demonstration." },
      null,
    );
    expect(gates.join("\n")).toMatch(/testimonialsNote is set/);
  });

  it("passes wording and setup without demo or placeholder text", () => {
    const content = {
      ...siteContent,
      registration: "Reg. MH-12345",
      testimonials: [],
      testimonialsNote: null,
    };
    const { setup } = readClinicSetup(
      variant("clinic.json", (clinic) => ({
        ...(clinic as object),
        phone: "+91 22 4000 1234",
        email: "hello@littlesteps.in",
        description: "A children's clinic.",
      })),
    );
    const real = {
      ...setup!,
      doctors: setup!.doctors.map((doctor) => ({ ...doctor, bio: null })),
    };
    expect(releaseGates(content, real)).toEqual([]);
  });
});
