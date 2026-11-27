"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireAdminClient } from "@/lib/auth";
import { logger } from "@/lib/logger";
import { slotsQuerySchema, toFieldErrors, type FieldErrors } from "@/lib/validation/booking";
import { staffBookingSchema } from "@/lib/validation/staff-booking";

/**
 * Staff booking. Every action re-verifies the administrator on the server; the database function
 * admin_create_appointment checks it again and owns the availability rules.
 */

export async function loadStaffSlotsAction(input: {
  doctorId: string;
  serviceId: string;
  date: string;
}): Promise<
  { ok: true; slots: { start: string; end: string }[] } | { ok: false; message: string }
> {
  const { supabase } = await requireAdminClient();
  const parsed = slotsQuerySchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Invalid request." };

  // The same function the public booking form uses, so staff see exactly the bookable times.
  const { data, error } = await supabase.rpc("get_available_slots", {
    p_doctor_id: parsed.data.doctorId,
    p_service_id: parsed.data.serviceId,
    p_date: parsed.data.date,
  });
  if (error) {
    logger.error("admin.staff_slots_failed", error);
    return { ok: false, message: "Could not load times." };
  }
  return {
    ok: true,
    slots: (data ?? []).map((row) => ({ start: row.slot_start, end: row.slot_end })),
  };
}

/**
 * `uncertain` means the request may or may not have been saved: the form must resend the SAME
 * attempt ID to find out (it can never create a second appointment).
 */
export type StaffBookingResult =
  | { ok: true; id: string; reference: string; replayed: boolean }
  | {
      ok: false;
      code:
        | "validation"
        | "slot_unavailable"
        | "attempt_conflict"
        | "attempt_expired"
        | "uncertain"
        | "error";
      message: string;
      fieldErrors?: FieldErrors;
      /** For `attempt_conflict`: the appointment this form already created. */
      id?: string;
      reference?: string;
    };

const rpcSchema = z.object({
  ok: z.boolean(),
  id: z.uuid().optional(),
  reference: z.string().optional(),
  replayed: z.boolean().optional(),
  error: z.string().optional(),
  field: z.string().optional(),
});

const FIELD_NAMES: Record<string, string> = {
  patient_name: "fullName",
  patient_phone: "mobile",
  patient_email: "email",
  age_range: "ageRange",
  visit_reason: "visitReason",
  consent: "consent",
  source: "source",
  status: "initialStatus",
};

export async function createStaffAppointmentAction(input: unknown): Promise<StaffBookingResult> {
  const { supabase } = await requireAdminClient();
  const parsed = staffBookingSchema.safeParse(input);
  if (!parsed.success) {
    const errors = toFieldErrors(parsed.error);
    const fieldErrors: FieldErrors = {};
    for (const [key, message] of Object.entries(errors)) {
      fieldErrors[key.replace(/^details\./, "")] = message;
    }
    return {
      ok: false,
      code: "validation",
      message: "Please check the highlighted fields.",
      fieldErrors,
    };
  }
  const value = parsed.data;
  const { data, error } = await supabase.rpc("admin_create_appointment", {
    p_attempt_id: value.attemptId,
    p_doctor_id: value.doctorId,
    p_service_id: value.serviceId,
    p_start_at: value.startAt,
    p_patient_name: value.details.fullName,
    p_patient_phone: value.details.mobile,
    p_source: value.source,
    p_status: value.initialStatus,
    p_consent: value.details.consent,
    p_patient_email: value.details.email,
    p_age_range: value.details.ageRange,
    p_visit_reason: value.details.visitReason,
  });

  if (error) {
    if (error.code === "42501") {
      return { ok: false, code: "error", message: "Your session has ended. Please sign in again." };
    }
    logger.error("admin.staff_booking_failed", error);
    return {
      ok: false,
      code: "uncertain",
      message:
        "We couldn't confirm whether the appointment was saved. Try again: the same request can never create a second appointment.",
    };
  }
  const result = rpcSchema.safeParse(data);
  if (!result.success) {
    logger.error("admin.staff_booking_unexpected_shape", result.error);
    return {
      ok: false,
      code: "uncertain",
      message: "Unexpected response. Try again: it can never create a second appointment.",
    };
  }
  const answer = result.data;

  if (answer.ok && answer.id && answer.reference) {
    logger.info(answer.replayed ? "admin.staff_booking_recovered" : "admin.staff_booking_created", {
      reference: answer.reference,
    });
    revalidatePath("/admin", "layout");
    return {
      ok: true,
      id: answer.id,
      reference: answer.reference,
      replayed: answer.replayed ?? false,
    };
  }

  switch (answer.error) {
    case "slot_unavailable":
      return {
        ok: false,
        code: "slot_unavailable",
        message:
          "That time is no longer free. Choose another time; the patient's details are kept.",
      };
    case "attempt_mismatch":
      return {
        ok: false,
        code: "attempt_conflict",
        id: answer.id,
        reference: answer.reference,
        message: `This form already created appointment ${answer.reference ?? ""} with the details entered earlier. Nothing new was booked. Open it to make changes.`,
      };
    case "attempt_expired":
      return {
        ok: false,
        code: "attempt_expired",
        message:
          "This form is too old to check. Search the appointments list before booking again.",
      };
    case "invalid_input": {
      const field = answer.field ? FIELD_NAMES[answer.field] : undefined;
      return {
        ok: false,
        code: "validation",
        message: "Some details could not be accepted. Please review them.",
        fieldErrors: field ? { [field]: "Please check this field." } : undefined,
      };
    }
    default:
      return { ok: false, code: "error", message: "Something went wrong. Please try again." };
  }
}
