import { describe, expect, it } from "vitest";

import {
  WHATSAPP_MAX_TEXT,
  whatsAppLink,
  whatsAppMessage,
  whatsAppNumber,
  type WhatsAppMessageInput,
} from "@/lib/whatsapp";

const base: WhatsAppMessageInput = {
  status: "pending",
  rescheduled: false,
  patientName: "Asha Rao",
  clinicName: "Little Steps Clinic",
  clinicPhone: "+91 22 4000 1234",
  doctorName: "Dr. Meera Iyer",
  serviceName: "General consultation",
  // 10:30 in Asia/Kolkata
  startAt: "2027-02-03T05:00:00.000Z",
  timeZone: "Asia/Kolkata",
  reference: "CF-ABCDE-FGHJK",
};

describe("WhatsApp message shortcut", () => {
  it("writes the message for the appointment's actual status", () => {
    const pending = whatsAppMessage(base)!;
    expect(pending.kind).toBe("pending");
    expect(pending.text).toMatch(/^Hello Asha Rao, this is Little Steps Clinic\. We have reserved/);
    expect(pending.text).toContain("Please reply to confirm");
    expect(pending.text).toContain("CF-ABCDE-FGHJK");
    expect(pending.text).not.toMatch(/is confirmed/);

    const confirmed = whatsAppMessage({ ...base, status: "confirmed" })!;
    expect(confirmed.kind).toBe("confirmed");
    expect(confirmed.text).toContain("is confirmed for");

    const moved = whatsAppMessage({ ...base, status: "confirmed", rescheduled: true })!;
    expect(moved.kind).toBe("rescheduled_confirmed");
    expect(moved.text).toContain("has been moved to");
    expect(moved.text).toContain("and is confirmed");

    const movedPending = whatsAppMessage({ ...base, rescheduled: true })!;
    expect(movedPending.kind).toBe("rescheduled_pending");
    expect(movedPending.text).not.toContain("is confirmed");

    const cancelled = whatsAppMessage({ ...base, status: "cancelled", rescheduled: true })!;
    expect(cancelled.kind).toBe("cancelled");
    expect(cancelled.text).toContain("has been cancelled");
  });

  it("offers nothing for finished appointments", () => {
    expect(whatsAppMessage({ ...base, status: "completed" })).toBeNull();
    expect(whatsAppLink("+919876543210", { ...base, status: "no_show" })).toEqual({
      ok: false,
      reason: "status",
    });
  });

  it("shows the date and time in the clinic's time zone", () => {
    const text = whatsAppMessage(base)!.text;
    expect(text).toMatch(/3 February 2027/);
    expect(text).toMatch(/10:30/);
  });

  it("validates the phone number in international format", () => {
    expect(whatsAppNumber("+919876543210")).toBe("919876543210");
    expect(whatsAppNumber(" +919876543210 ")).toBe("919876543210");
    for (const bad of ["9876543210", "+0123456789", "+91 98765 43210", "+91abc", "+1234567", ""]) {
      expect(whatsAppNumber(bad)).toBeNull();
    }
    expect(whatsAppLink("98765", base)).toEqual({ ok: false, reason: "phone" });
  });

  it("encodes the whole message safely into the link", () => {
    const link = whatsAppLink("+919876543210", {
      ...base,
      patientName: "Ánanya & Co?\nnext=1#x",
    });
    expect(link.ok).toBe(true);
    if (!link.ok) return;
    const url = new URL(link.href);
    expect(url.origin).toBe("https://wa.me");
    expect(url.pathname).toBe("/919876543210");
    expect([...url.searchParams.keys()]).toEqual(["text"]);
    expect(url.hash).toBe("");
    expect(url.searchParams.get("text")).toBe(link.text);
    // Line breaks and control characters in stored text become plain spaces.
    expect(link.text).toContain("Hello Ánanya & Co? next=1#x, this is");
  });

  it("never includes the reason for visit, internal notes or other private fields", () => {
    // The builder only accepts public appointment facts; extra fields are ignored entirely.
    const withPrivate = {
      ...base,
      visitReason: "fever and rash",
      adminNotes: "INTERNAL NOTE",
      cancellationReason: "staff only",
    } as WhatsAppMessageInput;
    for (const status of ["pending", "confirmed", "cancelled"] as const) {
      const text = whatsAppMessage({ ...withPrivate, status })!.text;
      expect(text).not.toMatch(/fever|rash|INTERNAL|staff only/i);
    }
  });

  it("refuses a message that would be too long", () => {
    const link = whatsAppLink("+919876543210", {
      ...base,
      serviceName: "x".repeat(WHATSAPP_MAX_TEXT),
    });
    expect(link).toEqual({ ok: false, reason: "too_long" });
  });
});
