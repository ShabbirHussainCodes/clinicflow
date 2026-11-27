import { formatDateLong, formatTime } from "@/lib/datetime";
import type { AppointmentStatus } from "@/lib/validation/admin";

/**
 * "Open WhatsApp" shortcut for staff: a wa.me link with a ready-written message that the staff
 * member reviews and sends THEMSELVES in WhatsApp. Opening the link sends nothing, changes nothing
 * and records nothing in ClinicFlow.
 *
 * The message only contains what the patient already sees on their confirmation page: name,
 * clinic, service, doctor, date, time and booking reference. Never the reason for visit, internal
 * notes, cancellation notes or anything medical.
 */

export type WhatsAppMessageKind =
  "pending" | "confirmed" | "rescheduled_pending" | "rescheduled_confirmed" | "cancelled";

export interface WhatsAppMessageInput {
  status: AppointmentStatus;
  /** True when the appointment has been moved to a new time at least once. */
  rescheduled: boolean;
  patientName: string;
  clinicName: string;
  clinicPhone: string;
  doctorName: string;
  serviceName: string;
  startAt: string;
  timeZone: string;
  reference: string;
}

export type WhatsAppLink =
  | { ok: true; kind: WhatsAppMessageKind; text: string; href: string }
  | { ok: false; reason: "status" | "phone" | "too_long" };

/** Longest message we put in a link: well inside what WhatsApp and browsers accept. */
export const WHATSAPP_MAX_TEXT = 1000;

/** E.164 (+919876543210) -> the digits wa.me expects (919876543210), or null if not valid. */
export function whatsAppNumber(e164: string): string | null {
  const value = e164.trim();
  return /^\+[1-9][0-9]{7,14}$/.test(value) ? value.slice(1) : null;
}

/** One line of plain text: no control characters, no line breaks, single spaces. */
function clean(value: string): string {
  return value
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function whatsAppMessageKind(
  status: AppointmentStatus,
  rescheduled: boolean,
): WhatsAppMessageKind | null {
  if (status === "pending") return rescheduled ? "rescheduled_pending" : "pending";
  if (status === "confirmed") return rescheduled ? "rescheduled_confirmed" : "confirmed";
  if (status === "cancelled") return "cancelled";
  return null; // completed / no-show: nothing to tell the patient about this booking
}

export function whatsAppMessage(input: WhatsAppMessageInput): {
  kind: WhatsAppMessageKind;
  text: string;
} | null {
  const kind = whatsAppMessageKind(input.status, input.rescheduled);
  if (!kind) return null;
  const name = clean(input.patientName);
  const clinic = clean(input.clinicName);
  const phone = clean(input.clinicPhone);
  const visit = `${clean(input.serviceName)} with ${clean(input.doctorName)}`;
  const when = `${formatDateLong(input.startAt, input.timeZone)} at ${formatTime(input.startAt, input.timeZone)}`;
  const ref = `booking reference ${clean(input.reference)}`;
  const hello = `Hello ${name}, this is ${clinic}.`;

  const body: Record<WhatsAppMessageKind, string> = {
    pending: `We have reserved ${visit} for you on ${when} (${ref}). Please reply to confirm that this time suits you, or call ${phone} to change it.`,
    confirmed: `Your appointment for ${visit} is confirmed for ${when} (${ref}). To change or cancel it, please call ${phone}.`,
    rescheduled_pending: `Your appointment for ${visit} has been moved to ${when} (${ref}). Please reply to confirm that the new time suits you, or call ${phone}.`,
    rescheduled_confirmed: `Your appointment for ${visit} has been moved to ${when} and is confirmed (${ref}). If the new time does not suit you, please call ${phone}.`,
    cancelled: `Your appointment for ${visit} on ${when} (${ref}) has been cancelled. To book another time, please call ${phone}.`,
  };
  return { kind, text: `${hello} ${body[kind]}` };
}

export function whatsAppLink(patientPhone: string, input: WhatsAppMessageInput): WhatsAppLink {
  const message = whatsAppMessage(input);
  if (!message) return { ok: false, reason: "status" };
  const number = whatsAppNumber(patientPhone);
  if (!number) return { ok: false, reason: "phone" };
  if (message.text.length > WHATSAPP_MAX_TEXT) return { ok: false, reason: "too_long" };
  return {
    ok: true,
    kind: message.kind,
    text: message.text,
    href: `https://wa.me/${number}?text=${encodeURIComponent(message.text)}`,
  };
}
