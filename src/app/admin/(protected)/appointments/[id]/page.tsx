import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  Mail,
  Phone,
  ShieldCheck,
  Stethoscope,
  UserRound,
} from "lucide-react";

import { AppointmentActions } from "@/components/admin/appointment-actions";
import { NotesForm } from "@/components/admin/notes-form";
import { WhatsAppShortcut } from "@/components/admin/whatsapp-shortcut";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/feedback";
import { StatusBadge } from "@/components/ui/status-badge";
import { requireAdmin } from "@/lib/auth";
import { getAppointmentDetail, getClinicSettings } from "@/lib/admin/queries";
import {
  addDays,
  formatDateLong,
  formatDateTime,
  formatTimeRange,
  nowMs,
  todayInZone,
} from "@/lib/datetime";
import { STATUS_LABELS, type AppointmentStatus } from "@/lib/validation/admin";
import { AGE_RANGE_LABELS, formatIndianMobile, type AgeRange } from "@/lib/validation/booking";
import { SOURCE_LABELS } from "@/lib/validation/staff-booking";
import { whatsAppLink } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Appointment" };

function historyLabel(
  item: {
    event: string;
    from_status: string | null;
    to_status: string | null;
    metadata: Record<string, unknown>;
  },
  timeZone: string,
): string {
  if (item.event === "created") {
    const source = typeof item.metadata.source === "string" ? item.metadata.source : null;
    return source === "phone" || source === "walk_in"
      ? `Booking created (${SOURCE_LABELS[source]!.toLowerCase()})`
      : source === "web"
        ? "Booking created online"
        : "Booking created";
  }
  if (item.event === "note_updated") return "Internal notes updated";
  if (item.event === "rescheduled") {
    const from =
      typeof item.metadata.from_start_at === "string"
        ? formatDateTime(item.metadata.from_start_at, timeZone)
        : "";
    const to =
      typeof item.metadata.to_start_at === "string"
        ? formatDateTime(item.metadata.to_start_at, timeZone)
        : "";
    return from && to ? `Rescheduled from ${from} to ${to}` : "Rescheduled";
  }
  const to = item.to_status as AppointmentStatus | null;
  return to ? `Status changed to ${STATUS_LABELS[to]}` : "Status changed";
}

export default async function AppointmentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const { id } = await params;
  const justCreated = (await searchParams).created === "1";
  const [appointment, clinic] = await Promise.all([getAppointmentDetail(id), getClinicSettings()]);
  if (!appointment) notFound();

  const tz = clinic.timezone;
  const today = todayInZone(tz);
  const hasStarted = Date.parse(appointment.start_at) <= nowMs();
  const whatsApp = whatsAppLink(appointment.patient_phone, {
    status: appointment.status,
    rescheduled: appointment.history.some((item) => item.event === "rescheduled"),
    patientName: appointment.patient_name,
    clinicName: clinic.name,
    clinicPhone: clinic.phone,
    doctorName: appointment.doctor.full_name,
    serviceName: appointment.service.name,
    startAt: appointment.start_at,
    timeZone: tz,
    reference: appointment.reference,
  });

  return (
    <>
      <Link
        href="/admin/appointments"
        className="mb-5 inline-flex items-center gap-1.5 rounded-xs text-sm font-semibold text-ink-700 hover:text-ink-900"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> All appointments
      </Link>

      {justCreated ? (
        <Alert
          tone="success"
          title={`Appointment ${appointment.reference} created`}
          className="mb-6"
          data-testid="created-notice"
        >
          It is saved as <strong>{STATUS_LABELS[appointment.status].toLowerCase()}</strong>. Give
          the patient the booking reference.
        </Alert>
      ) : null}

      <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-3xl sm:text-4xl" data-testid="detail-patient">
            {appointment.patient_name}
          </h1>
          <p className="mt-2 font-mono text-sm text-ink-500" data-testid="detail-reference">
            {appointment.reference}
          </p>
        </div>
        <StatusBadge status={appointment.status} className="self-start text-sm" />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="font-sans text-xl font-semibold tracking-normal">Appointment</h2>
            <dl className="mt-4 grid gap-5 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-ink-500 flex items-center gap-2">
                  <CalendarDays className="size-4 shrink-0 text-brand-600" aria-hidden="true" />
                  Date
                </dt>
                <dd className="font-semibold" data-testid="detail-date">
                  {formatDateLong(appointment.start_at, tz)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-ink-500 flex items-center gap-2">
                  <Clock className="size-4 shrink-0 text-brand-600" aria-hidden="true" />
                  Time
                </dt>
                <dd className="font-semibold" data-testid="detail-time">
                  {formatTimeRange(appointment.start_at, appointment.end_at, tz)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-ink-500 flex items-center gap-2">
                  <UserRound className="size-4 shrink-0 text-brand-600" aria-hidden="true" />
                  Doctor
                </dt>
                <dd className="font-semibold">{appointment.doctor.full_name}</dd>
                <dd className="text-sm text-ink-500">{appointment.doctor.specialization}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-ink-500 flex items-center gap-2">
                  <Stethoscope className="size-4 shrink-0 text-brand-600" aria-hidden="true" />
                  Service
                </dt>
                <dd className="font-semibold">{appointment.service.name}</dd>
                <dd className="text-sm text-ink-500">
                  About {appointment.service.duration_minutes} minutes
                </dd>
              </div>
            </dl>
            {appointment.cancellation_reason ? (
              <p className="mt-5 rounded-md bg-danger-50 p-3 text-sm text-ink-900">
                <span className="font-semibold">Cancellation reason:</span>{" "}
                {appointment.cancellation_reason}
              </p>
            ) : null}
          </Card>

          <Card className="p-6">
            <h2 className="font-sans text-xl font-semibold tracking-normal">Patient</h2>
            <dl className="mt-4 grid gap-5 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-ink-500 flex items-center gap-2">
                  <Phone className="size-4 shrink-0 text-brand-600" aria-hidden="true" />
                  Mobile
                </dt>
                <dd>
                  <a
                    className="font-semibold text-brand-800 underline-offset-2 hover:underline"
                    href={`tel:${appointment.patient_phone}`}
                  >
                    {formatIndianMobile(appointment.patient_phone)}
                  </a>
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs font-semibold uppercase tracking-wider text-ink-500 flex items-center gap-2">
                  <Mail className="size-4 shrink-0 text-brand-600" aria-hidden="true" />
                  Email
                </dt>
                <dd className="break-all">
                  {appointment.patient_email ? (
                    <a
                      className="font-semibold text-brand-800 underline-offset-2 hover:underline"
                      href={`mailto:${appointment.patient_email}`}
                    >
                      {appointment.patient_email}
                    </a>
                  ) : (
                    <span className="text-ink-500">Not provided</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-ink-500">
                  Age range
                </dt>
                <dd>
                  {appointment.age_range ? (
                    (AGE_RANGE_LABELS[appointment.age_range as AgeRange] ?? appointment.age_range)
                  ) : (
                    <span className="text-ink-500">Not provided</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-ink-500">
                  Booked
                </dt>
                <dd>
                  {formatDateTime(appointment.created_at, tz)}{" "}
                  <span className="text-ink-500" data-testid="detail-source">
                    · {(SOURCE_LABELS[appointment.source] ?? "By staff").toLowerCase()}
                  </span>
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs font-semibold uppercase tracking-wider text-ink-500">
                  Reason for visit
                </dt>
                <dd className="whitespace-pre-wrap break-words">
                  {appointment.visit_reason ?? <span className="text-ink-500">Not provided</span>}
                </dd>
              </div>
            </dl>
            <p className="mt-5 flex items-start gap-2 rounded-md bg-brand-50 p-3 text-sm text-brand-900">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" />
              Patient consented to be contacted about this appointment on{" "}
              {formatDateTime(appointment.consent_at, tz)}.
            </p>
          </Card>

          <Card className="p-6">
            <h2 className="font-sans text-xl font-semibold tracking-normal">History</h2>
            <ol className="mt-5 space-y-5 border-l-2 border-sand-200 pl-6">
              {appointment.history.map((item) => (
                <li key={item.id} className="relative">
                  <span
                    className="absolute -left-[1.9rem] top-1.5 size-3 rounded-full border-2 border-surface bg-brand-600 ring-2 ring-brand-100"
                    aria-hidden="true"
                  />
                  <p className="font-semibold text-ink-900">{historyLabel(item, tz)}</p>
                  <p className="text-sm text-ink-500">
                    {formatDateTime(item.created_at, tz)} ·{" "}
                    {item.by_staff
                      ? item.staff_name
                        ? `by ${item.staff_name}`
                        : "by staff"
                      : "by patient or system"}
                  </p>
                  {item.note ? <p className="mt-1 text-sm text-ink-700">“{item.note}”</p> : null}
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="space-y-6 lg:sticky lg:top-8">
          <Card className="p-6">
            <h2 className="mb-4 font-sans text-xl font-semibold tracking-normal">Actions</h2>
            <AppointmentActions
              appointmentId={appointment.id}
              status={appointment.status}
              hasStarted={hasStarted}
              timeZone={tz}
              today={today}
              lastDate={addDays(today, clinic.booking_window_days)}
              patientName={appointment.patient_name}
            />
          </Card>
          <Card className="p-6">
            <WhatsAppShortcut link={whatsApp} />
          </Card>
          <Card className="p-6">
            <NotesForm
              appointmentId={appointment.id}
              initialNotes={appointment.admin_notes ?? ""}
            />
          </Card>
        </div>
      </div>
    </>
  );
}
