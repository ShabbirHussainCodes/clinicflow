import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";

import { DoctorPortrait } from "@/components/public/doctor-portrait";
import { cn } from "@/lib/cn";
import type { Doctor } from "@/lib/data/catalog";

function shortName(fullName: string): string {
  return fullName.split(" ").slice(0, 2).join(" ");
}

/**
 * A doctor as a card. `portrait` gives every doctor a 4:5 photo (or initials tile); without any
 * photographs use `portrait={false}`: a small initials badge, which looks finished instead of a row
 * of empty picture frames. `detailed` (the doctors page) adds experience, languages, timings and the
 * biography. `sample` marks demo portraits as sample profiles.
 */
export function DoctorCard({
  doctor,
  detailed = false,
  portrait = true,
  sample = false,
}: {
  doctor: Doctor;
  detailed?: boolean;
  portrait?: boolean;
  sample?: boolean;
}) {
  return (
    <article
      id={detailed ? doctor.slug : undefined}
      className={cn(
        "group flex h-full scroll-mt-28 overflow-hidden rounded-lg border border-sand-200 bg-surface shadow-card transition-shadow duration-150 hover:shadow-raised",
        portrait ? (detailed ? "flex-col" : "max-sm:flex-row sm:flex-col") : "flex-col p-5 sm:p-6",
      )}
    >
      {portrait ? (
        <div className={cn("relative", !detailed && "max-sm:w-28 max-sm:shrink-0")}>
          <DoctorPortrait
            name={doctor.full_name}
            photoUrl={doctor.photoUrl}
            tone={doctor.avatar_theme}
            sizes="(min-width: 1280px) 22vw, (min-width: 640px) 44vw, 92vw"
            initialsClassName="text-7xl"
          />
          {sample && doctor.photoUrl ? (
            <span
              className={cn(
                "absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-ink-900 shadow-card",
                !detailed && "max-sm:hidden",
              )}
            >
              Sample doctor profile
            </span>
          ) : null}
        </div>
      ) : (
        <DoctorPortrait
          name={doctor.full_name}
          photoUrl={null}
          tone={doctor.avatar_theme}
          sizes="56px"
          shape="square"
          className="size-14 rounded-sm"
          initialsClassName="text-xl"
        />
      )}
      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col",
          portrait ? (detailed ? "p-5 sm:p-6" : "p-4 sm:p-6") : "mt-4",
        )}
      >
        <h3 className="text-lg font-semibold leading-tight tracking-[-0.01em] sm:text-xl">
          {doctor.full_name}
        </h3>
        <p className="mt-1.5 font-semibold text-brand-700">{doctor.specialization}</p>
        <p className="text-sm text-ink-500">{doctor.qualification}</p>
        {sample ? (
          <p
            className={cn(
              "mt-2 text-xs font-semibold text-ink-500",
              doctor.photoUrl && (detailed ? "hidden" : "sm:hidden"),
            )}
          >
            Sample doctor profile
          </p>
        ) : null}

        {!detailed ? (
          <div className="mt-3 flex gap-2 text-sm text-ink-700" data-testid="doctor-timings">
            <Clock className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" />
            <p>
              <span className="sr-only">In clinic: </span>
              {doctor.availability.length === 0
                ? "Timings coming soon"
                : doctor.availability.slice(0, 2).map((line) => (
                    <span key={`${line.days}-${line.hours}`} className="block">
                      <span className="font-semibold text-ink-900">{line.days}</span>{" "}
                      <span className="whitespace-nowrap tabular-nums">{line.hours}</span>
                    </span>
                  ))}
              {doctor.availability.length > 2 ? (
                <span className="block text-ink-500">More times on the profile</span>
              ) : null}
            </p>
          </div>
        ) : null}

        {detailed ? (
          <dl className="mt-4 space-y-2 border-t border-sand-200 pt-4 text-sm">
            <div className="flex gap-3">
              <dt className="w-[4.75rem] shrink-0 text-ink-500">Experience</dt>
              <dd className="text-ink-900">{doctor.experience_years} years</dd>
            </div>
            {doctor.languages.length > 0 ? (
              <div className="flex gap-3">
                <dt className="w-[4.75rem] shrink-0 text-ink-500">Speaks</dt>
                <dd className="text-ink-900">{doctor.languages.join(", ")}</dd>
              </div>
            ) : null}
            <div className="flex gap-3">
              <dt className="w-[4.75rem] shrink-0 text-ink-500">In clinic</dt>
              <dd className="text-ink-900">
                {doctor.availability.length === 0
                  ? "Timings coming soon"
                  : doctor.availability.map((line) => (
                      <span key={`${line.days}-${line.hours}`} className="block">
                        <span className="font-semibold">{line.days}</span>{" "}
                        <span className="whitespace-nowrap tabular-nums">{line.hours}</span>
                      </span>
                    ))}
              </dd>
            </div>
          </dl>
        ) : null}

        {detailed && doctor.bio ? (
          <p className="mt-4 text-[0.9375rem] text-ink-700">{doctor.bio}</p>
        ) : null}

        <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-0 pt-3 sm:pt-5">
          <Link
            href={`/book?doctor=${doctor.slug}`}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xs font-semibold text-brand-700 hover:text-brand-800"
          >
            Book with {shortName(doctor.full_name)}
            <ArrowRight
              className="size-4 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
          {!detailed ? (
            <Link
              href={`/doctors#${doctor.slug}`}
              className="inline-flex min-h-11 items-center rounded-xs text-sm font-semibold text-ink-700 underline-offset-4 hover:text-ink-900 hover:underline"
              aria-label={`Profile of ${doctor.full_name}`}
            >
              Profile
            </Link>
          ) : null}
        </div>
      </div>
    </article>
  );
}
