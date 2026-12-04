import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Inbox } from "lucide-react";

import { AppointmentFiltersForm } from "@/components/admin/appointment-filters";
import { AppointmentsTable } from "@/components/admin/appointments-table";
import { PageHeader } from "@/components/admin/page-header";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { requireAdmin } from "@/lib/auth";
import {
  getClinicSettings,
  getFilterOptions,
  searchAppointments,
  searchFromFilters,
} from "@/lib/admin/queries";
import { todayInZone } from "@/lib/datetime";
import {
  PAGE_SIZE,
  parseAppointmentFilters,
  type AppointmentFilters,
} from "@/lib/validation/admin";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Appointments" };

function pageHref(filters: AppointmentFilters, page: number, all = false): string {
  const params = new URLSearchParams();
  if (all) params.set("all", "1");
  if (filters.q) params.set("q", filters.q);
  if (filters.status) params.set("status", filters.status);
  if (filters.doctor) params.set("doctor", filters.doctor);
  if (filters.service) params.set("service", filters.service);
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (filters.sort !== "start_asc") params.set("sort", filters.sort);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/admin/appointments?${query}` : "/admin/appointments";
}

export default async function AppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const raw = await searchParams;
  const filters = parseAppointmentFilters(raw);
  const [clinic, options] = await Promise.all([getClinicSettings(), getFilterOptions()]);
  const today = todayInZone(clinic.timezone);

  const filtered = Boolean(
    filters.q || filters.status || filters.doctor || filters.service || filters.from || filters.to,
  );
  const showAll = (Array.isArray(raw.all) ? raw.all[0] : raw.all) === "1";
  // With nothing chosen the list starts today. The "From date" box stays empty, so a search from
  // this page still looks through every booking.
  const upcomingOnly = !filtered && !showAll && filters.sort === "start_asc";
  const { total, rows } = await searchAppointments(
    searchFromFilters(upcomingOnly ? { ...filters, from: today } : filters),
  );

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const first = total === 0 ? 0 : (filters.page - 1) * PAGE_SIZE + 1;
  const last = Math.min(total, filters.page * PAGE_SIZE);
  return (
    <>
      <PageHeader
        title="Appointments"
        description="Search, filter and manage every booking."
        actions={
          <ButtonLink href="/admin/appointments/new" data-testid="new-appointment">
            New appointment
          </ButtonLink>
        }
      />

      <AppointmentFiltersForm
        filters={filters}
        doctors={options.doctors}
        services={options.services}
        today={today}
      />

      <p className="mb-3 mt-6 text-sm text-ink-500" aria-live="polite" data-testid="result-count">
        {total === 0
          ? "No appointments match"
          : `Showing ${first}–${last} of ${total} appointment${total === 1 ? "" : "s"}${upcomingOnly ? " from today onwards" : ""}`}
        {upcomingOnly ? (
          <>
            {" · "}
            <Link
              href="/admin/appointments?all=1"
              className="font-semibold text-brand-700 underline underline-offset-2"
            >
              Show past bookings too
            </Link>
          </>
        ) : null}
        {showAll && !filtered ? (
          <>
            {" · "}
            <Link
              href="/admin/appointments"
              className="font-semibold text-brand-700 underline underline-offset-2"
            >
              Only from today
            </Link>
          </>
        ) : null}
      </p>

      {rows.length === 0 ? (
        <EmptyState
          icon={<Inbox className="size-6" aria-hidden="true" />}
          title={
            filtered
              ? "No appointments match these filters"
              : upcomingOnly
                ? "No appointments from today onwards"
                : "No appointments yet"
          }
          action={
            filtered ? (
              <Link
                href="/admin/appointments"
                className="font-semibold text-brand-700 underline underline-offset-2"
              >
                Clear all filters
              </Link>
            ) : undefined
          }
        >
          {filtered
            ? "Try widening the date range or removing a filter."
            : "Bookings made on the website will appear here."}
        </EmptyState>
      ) : (
        <AppointmentsTable rows={rows} timeZone={clinic.timezone} />
      )}

      {pages > 1 ? (
        <nav aria-label="Pagination" className="mt-6 flex items-center justify-between gap-3">
          {filters.page > 1 ? (
            <Link
              href={pageHref(filters, filters.page - 1, showAll)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-sm border border-sand-300 bg-surface px-4 font-semibold hover:bg-sand-50"
            >
              <ChevronLeft className="size-4" aria-hidden="true" /> Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-ink-500">
            Page {filters.page} of {pages}
          </span>
          {filters.page < pages ? (
            <Link
              href={pageHref(filters, filters.page + 1, showAll)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-sm border border-sand-300 bg-surface px-4 font-semibold hover:bg-sand-50"
            >
              Next <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </>
  );
}
