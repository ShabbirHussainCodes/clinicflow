import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { PageHeader } from "@/components/admin/page-header";
import { StaffBookingForm } from "@/components/admin/staff-booking-form";
import { Alert } from "@/components/ui/feedback";
import { requireAdmin } from "@/lib/auth";
import { getCatalog } from "@/lib/data/catalog";
import { addDays, todayInZone } from "@/lib/datetime";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "New appointment" };

export default async function NewAppointmentPage() {
  await requireAdmin();
  // Active services and doctors only: the same choices the public booking form offers.
  const { clinic, services, doctors } = await getCatalog();
  const today = todayInZone(clinic.timezone);
  const bookable = doctors.filter((doctor) => doctor.serviceIds.length > 0);

  return (
    <>
      <Link
        href="/admin/appointments"
        className="mb-5 inline-flex min-h-11 items-center gap-1.5 rounded-xs text-sm font-semibold text-ink-700 hover:text-ink-900"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> All appointments
      </Link>
      <PageHeader
        title="New appointment"
        description={`For a patient on the phone or at the desk. Only times that are free under the clinic's rules are offered, the same as online booking. Times are in ${clinic.timezone}.`}
      />
      {services.length === 0 || bookable.length === 0 ? (
        <Alert tone="info" title="Nothing to book yet">
          Add active doctors and services first.
        </Alert>
      ) : (
        <div className="max-w-4xl">
          <StaffBookingForm
            services={services.map((service) => ({ id: service.id, name: service.name }))}
            doctors={bookable.map((doctor) => ({
              id: doctor.id,
              name: doctor.full_name,
              serviceIds: doctor.serviceIds,
            }))}
            timeZone={clinic.timezone}
            today={today}
            lastDate={addDays(today, clinic.booking_window_days)}
          />
        </div>
      )}
    </>
  );
}
