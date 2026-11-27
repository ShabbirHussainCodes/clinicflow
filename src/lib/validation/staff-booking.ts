import { z } from "zod";

import {
  attemptIdSchema,
  patientDetailsSchema,
  slotSelectionSchema,
} from "@/lib/validation/booking";

/** How a staff member took the booking. Online bookings are always "web". */
export const STAFF_BOOKING_SOURCES = ["phone", "walk_in"] as const;
export type StaffBookingSource = (typeof STAFF_BOOKING_SOURCES)[number];

export const SOURCE_LABELS: Record<string, string> = {
  web: "Online",
  phone: "Phone call",
  walk_in: "Walk-in",
  admin: "By staff",
};

/** The status a staff booking starts in. It is always chosen explicitly, never defaulted. */
export const STAFF_INITIAL_STATUSES = ["confirmed", "pending"] as const;
export type StaffInitialStatus = (typeof STAFF_INITIAL_STATUSES)[number];

/**
 * A booking entered by staff for a patient on the phone or at the desk. The database
 * (admin_create_appointment) applies the same availability rules as online booking.
 */
export const staffBookingSchema = slotSelectionSchema.extend({
  attemptId: attemptIdSchema,
  source: z.enum(STAFF_BOOKING_SOURCES, { error: "Choose how the patient booked." }),
  initialStatus: z.enum(STAFF_INITIAL_STATUSES, {
    error: "Choose whether the appointment is confirmed now.",
  }),
  details: patientDetailsSchema.extend({
    consent: z.literal(true, {
      error: "Confirm that the patient agreed to be contacted about this appointment.",
    }),
  }),
});

export type StaffBookingInput = z.input<typeof staffBookingSchema>;
