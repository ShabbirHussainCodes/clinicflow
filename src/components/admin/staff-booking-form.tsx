"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarPlus, RefreshCw } from "lucide-react";

import {
  createStaffAppointmentAction,
  loadStaffSlotsAction,
  type StaffBookingResult,
} from "@/app/admin/(protected)/appointments/new/actions";
import { Alert } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { CheckboxField, SelectField, TextAreaField, TextField } from "@/components/ui/fields";
import { attemptAfterResult, createAttempt, type StoredAttempt } from "@/lib/booking-attempt";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/datetime";
import {
  AGE_RANGES,
  AGE_RANGE_LABELS,
  VISIT_REASON_MAX,
  type FieldErrors,
} from "@/lib/validation/booking";
import type { StaffBookingSource, StaffInitialStatus } from "@/lib/validation/staff-booking";

interface Option {
  id: string;
  name: string;
}

interface DoctorOption extends Option {
  serviceIds: string[];
}

const choiceClass = cn(
  "flex min-h-11 cursor-pointer items-start gap-3 rounded-md border p-3.5",
  "has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-500",
);

function Choice<T extends string>({
  name,
  value,
  checked,
  onChange,
  title,
  hint,
  testId,
}: {
  name: string;
  value: T;
  checked: boolean;
  onChange: (value: T) => void;
  title: string;
  hint: string;
  testId: string;
}) {
  return (
    <label
      className={cn(
        choiceClass,
        checked
          ? "border-brand-700 bg-brand-50"
          : "border-sand-300 bg-surface hover:border-brand-600",
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onChange(value)}
        className="mt-0.5 size-5 shrink-0 accent-brand-700"
        data-testid={testId}
      />
      <span>
        <span className="block font-semibold text-ink-900">{title}</span>
        <span className="block text-sm text-ink-500">{hint}</span>
      </span>
    </label>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={id} className="mt-2 text-sm font-medium text-danger-700">
      {message}
    </p>
  ) : null;
}

/**
 * Staff booking for a patient on the phone or at the desk. Times come from the same database
 * function as online booking. One attempt ID is reused until the outcome is known, so a double
 * click or a retry after a lost response can never create a second appointment.
 */
export function StaffBookingForm({
  services,
  doctors,
  timeZone,
  today,
  lastDate,
}: {
  services: Option[];
  doctors: DoctorOption[];
  timeZone: string;
  today: string;
  lastDate: string;
}) {
  const router = useRouter();
  const [source, setSource] = useState<StaffBookingSource | null>(null);
  const [initialStatus, setInitialStatus] = useState<StaffInitialStatus | null>(null);
  const [serviceId, setServiceId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [date, setDate] = useState("");
  const [slots, setSlots] = useState<{ start: string; end: string }[]>([]);
  const [slotsState, setSlotsState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [slotStart, setSlotStart] = useState("");
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [ageRange, setAgeRange] = useState("");
  const [visitReason, setVisitReason] = useState("");
  const [consent, setConsent] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<Extract<StaffBookingResult, { ok: false }> | null>(null);

  const attempt = useRef<StoredAttempt | null>(null);
  const uncertainSends = useRef(0);
  const inFlight = useRef(false);
  const slotsRequest = useRef(0);

  const doctorsForService = useMemo(
    () => doctors.filter((doctor) => doctor.serviceIds.includes(serviceId)),
    [doctors, serviceId],
  );

  async function loadSlots(nextDoctor: string, nextService: string, nextDate: string) {
    const request = ++slotsRequest.current;
    setSlotStart("");
    setSlots([]);
    if (!nextDoctor || !nextService || !nextDate) {
      setSlotsState("idle");
      return;
    }
    setSlotsState("loading");
    const result = await loadStaffSlotsAction({
      doctorId: nextDoctor,
      serviceId: nextService,
      date: nextDate,
    }).catch(() => ({ ok: false as const }));
    if (request !== slotsRequest.current) return;
    if (result.ok) {
      setSlots(result.slots);
      setSlotsState("ready");
    } else {
      setSlotsState("error");
    }
  }

  function clearError(field: string) {
    setFieldErrors((current) => {
      if (!(field in current)) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (inFlight.current) return; // a second click while saving does nothing
    inFlight.current = true;
    const current = attempt.current ?? createAttempt();
    attempt.current = current;
    const wasUncertain = uncertainSends.current > 0;
    setSubmitting(true);
    setFailure(null);
    try {
      const result = await createStaffAppointmentAction({
        attemptId: current.id,
        doctorId,
        serviceId,
        startAt: slotStart,
        source,
        initialStatus,
        details: { fullName, mobile, email, ageRange, visitReason, consent },
      }).catch((): StaffBookingResult => ({
        ok: false,
        code: "uncertain",
        message:
          "The connection was interrupted, so the appointment may have been saved. Try again: the same request can never create a second appointment.",
      }));

      if (result.ok) {
        attempt.current = null;
        uncertainSends.current = 0;
        router.push(`/admin/appointments/${result.id}?created=1`);
        return;
      }
      if (result.code === "uncertain") uncertainSends.current += 1;
      else if (attemptAfterResult(result, wasUncertain) === "forget") {
        attempt.current = null;
        uncertainSends.current = 0;
      }
      setFieldErrors(result.fieldErrors ?? {});
      setFailure(result);
      if (result.code === "slot_unavailable") void loadSlots(doctorId, serviceId, date);
      inFlight.current = false;
      setSubmitting(false);
    } catch {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  const uncertain = failure?.code === "uncertain";
  const sectionClass = "rounded-lg border border-sand-200 bg-surface p-5 shadow-card sm:p-6";
  const legendClass = "font-sans text-lg font-semibold tracking-normal text-ink-900";

  return (
    <form onSubmit={submit} noValidate className="space-y-6" data-testid="staff-booking-form">
      <fieldset className={sectionClass}>
        <legend className={cn(legendClass, "float-left mb-4 w-full")}>
          How did the patient book?
        </legend>
        <div className="clear-left grid gap-3 sm:grid-cols-2">
          <Choice
            name="source"
            value="phone"
            checked={source === "phone"}
            onChange={(value) => {
              setSource(value);
              clearError("source");
            }}
            title="Phone call"
            hint="The patient called the clinic."
            testId="source-phone"
          />
          <Choice
            name="source"
            value="walk_in"
            checked={source === "walk_in"}
            onChange={(value) => {
              setSource(value);
              clearError("source");
            }}
            title="Walk-in"
            hint="The patient is at the front desk."
            testId="source-walk-in"
          />
        </div>
        <FieldError id="source-error" message={fieldErrors.source} />
      </fieldset>

      <fieldset className={sectionClass}>
        <legend className={cn(legendClass, "float-left mb-4 w-full")}>
          Service, doctor and time
        </legend>
        <div className="clear-left grid gap-5 sm:grid-cols-2">
          <SelectField
            label="Service"
            value={serviceId}
            error={fieldErrors.serviceId}
            onChange={(event) => {
              const next = event.target.value;
              setServiceId(next);
              const keepDoctor = doctors.some(
                (doctor) => doctor.id === doctorId && doctor.serviceIds.includes(next),
              );
              const nextDoctor = keepDoctor ? doctorId : "";
              setDoctorId(nextDoctor);
              void loadSlots(nextDoctor, next, date);
            }}
            data-testid="staff-service"
          >
            <option value="">Choose a service</option>
            {services.map((service) => (
              <option key={service.id} value={service.id}>
                {service.name}
              </option>
            ))}
          </SelectField>
          <SelectField
            label="Doctor"
            value={doctorId}
            disabled={!serviceId}
            error={fieldErrors.doctorId}
            hint={!serviceId ? "Choose a service first." : undefined}
            onChange={(event) => {
              setDoctorId(event.target.value);
              void loadSlots(event.target.value, serviceId, date);
            }}
            data-testid="staff-doctor"
          >
            <option value="">Choose a doctor</option>
            {doctorsForService.map((doctor) => (
              <option key={doctor.id} value={doctor.id}>
                {doctor.name}
              </option>
            ))}
          </SelectField>
          <TextField
            label="Date"
            type="date"
            min={today}
            max={lastDate}
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              void loadSlots(doctorId, serviceId, event.target.value);
            }}
            data-testid="staff-date"
          />
        </div>

        <div aria-live="polite" className="mt-5">
          {slotsState === "idle" ? (
            <p className="text-sm text-ink-500">
              Choose a service, doctor and date to see the free times.
            </p>
          ) : null}
          {slotsState === "loading" ? (
            <p className="text-sm text-ink-500">Loading available times…</p>
          ) : null}
          {slotsState === "error" ? (
            <Alert tone="danger" title="Couldn't load times for that day">
              <Button
                type="button"
                variant="secondary"
                className="mt-2"
                onClick={() => void loadSlots(doctorId, serviceId, date)}
              >
                Retry
              </Button>
            </Alert>
          ) : null}
          {slotsState === "ready" && slots.length === 0 ? (
            <Alert tone="info" title="No free times on this day">
              The doctor may be off, on leave, on a break or fully booked. Times closer than the
              clinic&rsquo;s minimum notice are not offered.
            </Alert>
          ) : null}
          {slotsState === "ready" && slots.length > 0 ? (
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Available times</legend>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">
                {slots.map((slot) => (
                  <label
                    key={slot.start}
                    className={cn(
                      "flex min-h-11 cursor-pointer items-center justify-center rounded-sm border text-sm font-semibold tabular-nums",
                      "has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-500",
                      slotStart === slot.start
                        ? "border-brand-700 bg-brand-700 text-white"
                        : "border-sand-300 hover:border-brand-600 hover:bg-brand-50",
                    )}
                  >
                    <input
                      type="radio"
                      name="staff-slot"
                      value={slot.start}
                      checked={slotStart === slot.start}
                      onChange={() => {
                        setSlotStart(slot.start);
                        clearError("startAt");
                      }}
                      className="sr-only"
                    />
                    {formatTime(slot.start, timeZone)}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}
          <FieldError
            id="slot-error"
            message={fieldErrors.startAt ? "Choose a time." : undefined}
          />
        </div>
      </fieldset>

      <fieldset className={sectionClass}>
        <legend className={cn(legendClass, "float-left mb-4 w-full")}>Patient</legend>
        <div className="clear-left grid gap-5 sm:grid-cols-2">
          <TextField
            label="Full name"
            autoComplete="off"
            value={fullName}
            error={fieldErrors.fullName}
            onChange={(event) => {
              setFullName(event.target.value);
              clearError("fullName");
            }}
            data-testid="staff-name"
          />
          <TextField
            label="Mobile number"
            type="tel"
            inputMode="tel"
            autoComplete="off"
            hint="10-digit Indian mobile number."
            value={mobile}
            error={fieldErrors.mobile}
            onChange={(event) => {
              setMobile(event.target.value);
              clearError("mobile");
            }}
            data-testid="staff-mobile"
          />
          <TextField
            label="Email"
            type="email"
            optional
            autoComplete="off"
            value={email}
            error={fieldErrors.email}
            onChange={(event) => {
              setEmail(event.target.value);
              clearError("email");
            }}
          />
          <SelectField
            label="Age range"
            optional
            value={ageRange}
            error={fieldErrors.ageRange}
            onChange={(event) => setAgeRange(event.target.value)}
          >
            <option value="">Not given</option>
            {AGE_RANGES.map((range) => (
              <option key={range} value={range}>
                {AGE_RANGE_LABELS[range]}
              </option>
            ))}
          </SelectField>
          <TextAreaField
            label="Reason for visit"
            optional
            wrapperClassName="sm:col-span-2"
            hint="A few words only. Do not record diagnoses or medical history here."
            value={visitReason}
            maxLength={VISIT_REASON_MAX}
            rows={2}
            error={fieldErrors.visitReason}
            onChange={(event) => setVisitReason(event.target.value)}
          />
          <CheckboxField
            className="sm:col-span-2"
            label="The patient agreed that the clinic may contact them about this appointment."
            checked={consent}
            error={fieldErrors.consent}
            onChange={(event) => {
              setConsent(event.target.checked);
              clearError("consent");
            }}
            data-testid="staff-consent"
          />
        </div>
      </fieldset>

      <fieldset className={sectionClass}>
        <legend className={cn(legendClass, "float-left mb-4 w-full")}>Status after saving</legend>
        <div className="clear-left grid gap-3 sm:grid-cols-2">
          <Choice
            name="initial-status"
            value="confirmed"
            checked={initialStatus === "confirmed"}
            onChange={(value) => {
              setInitialStatus(value);
              clearError("initialStatus");
            }}
            title="Confirmed"
            hint="The patient has agreed this time with you."
            testId="status-confirmed"
          />
          <Choice
            name="initial-status"
            value="pending"
            checked={initialStatus === "pending"}
            onChange={(value) => {
              setInitialStatus(value);
              clearError("initialStatus");
            }}
            title="Pending"
            hint="The time is held, but still has to be confirmed."
            testId="status-pending"
          />
        </div>
        <FieldError id="status-error" message={fieldErrors.initialStatus} />
      </fieldset>

      <div aria-live="assertive" className="empty:hidden" data-testid="staff-booking-feedback">
        {failure ? (
          <Alert
            tone={uncertain ? "warning" : "danger"}
            title={
              uncertain
                ? "We couldn't confirm the appointment was saved"
                : "The appointment was not created"
            }
          >
            <p>{failure.message}</p>
            {failure.id && failure.reference ? (
              <p className="mt-2">
                <Link
                  href={`/admin/appointments/${failure.id}`}
                  className="font-semibold text-brand-700 underline underline-offset-2 hover:text-brand-800"
                >
                  Open appointment {failure.reference}
                </Link>
              </p>
            ) : null}
          </Alert>
        ) : null}
      </div>

      <div className="flex flex-col-reverse gap-3 max-sm:sticky max-sm:bottom-0 max-sm:-mx-4 max-sm:border-t max-sm:border-sand-200 max-sm:bg-paper/95 max-sm:px-4 max-sm:py-3 max-sm:backdrop-blur-sm sm:flex-row sm:justify-end">
        <Link
          href="/admin/appointments"
          className="inline-flex min-h-11 items-center justify-center rounded-sm px-4 font-semibold text-ink-700 hover:text-ink-900"
        >
          Cancel
        </Link>
        <Button
          type="submit"
          size="lg"
          loading={submitting}
          icon={
            uncertain ? (
              <RefreshCw className="size-5" aria-hidden="true" />
            ) : (
              <CalendarPlus className="size-5" aria-hidden="true" />
            )
          }
          data-testid="staff-submit"
        >
          {submitting ? "Saving…" : uncertain ? "Try again" : "Create appointment"}
        </Button>
      </div>
    </form>
  );
}
