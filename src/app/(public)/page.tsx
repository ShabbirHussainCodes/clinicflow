import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { AboutSection } from "@/components/public/about-section";
import { AvailabilityPanel } from "@/components/public/availability-panel";
import { ClosingCta } from "@/components/public/closing-cta";
import { DoctorCard } from "@/components/public/doctor-card";
import { FaqSection } from "@/components/public/faq-section";
import { Hero } from "@/components/public/hero";
import { HowItWorks } from "@/components/public/how-it-works";
import { LocationSection } from "@/components/public/location-section";
import { PhotoFrame } from "@/components/public/photo-frame";
import { ServicesList } from "@/components/public/services-list";
import { Testimonials } from "@/components/public/testimonials";
import { siteContent } from "@/config/site";
import { cn } from "@/lib/cn";
import { getCatalog } from "@/lib/data/catalog";
import { doctorGridClass } from "@/lib/doctor-grid";
import { getNextAvailability } from "@/lib/data/next-slots";
import { nowMs } from "@/lib/datetime";
import { getEnv } from "@/lib/env";
import { clinicPhoto } from "@/lib/public-images";
import { fillText, localityOf, telHref } from "@/lib/site-text";

export const dynamic = "force-dynamic";

const textLink =
  "inline-flex min-h-11 items-center gap-1.5 self-start rounded-xs font-semibold text-brand-700 hover:text-brand-800 sm:self-auto";

export default async function HomePage() {
  const [catalog, availability] = await Promise.all([getCatalog(), getNextAvailability()]);
  const { clinic, services, doctors, openDaysPerWeek } = catalog;
  const text = (value: string) => fillText(value, clinic);
  const phoneHref = telHref(clinic.phone);
  // Fictional demo doctors are labelled as sample profiles while the demo notice is on.
  const sampleImages = getEnv().SHOW_DEMO_NOTICE;

  const { hero, about } = siteContent;
  const locality = localityOf(clinic);
  const eyebrow = [
    locality === clinic.city ? clinic.city : `${locality}, ${clinic.city}`,
    siteContent.establishedYear ? `Since ${siteContent.establishedYear}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const roomPhoto = clinicPhoto("room");
  // Only counts from the clinic's own records (no summed experience or other invented figures).
  const facts = [
    doctors.length > 0 ? `${doctors.length} ${doctors.length === 1 ? "doctor" : "doctors"}` : null,
    services.length > 0
      ? `${services.length} ${services.length === 1 ? "service" : "services"} to book online`
      : null,
    openDaysPerWeek > 0
      ? `Open ${openDaysPerWeek} ${openDaysPerWeek === 1 ? "day" : "days"} a week`
      : null,
  ].filter((fact): fact is string => fact !== null);
  const withPortraits = doctors.some((d) => d.photoUrl);

  return (
    <>
      <Hero
        eyebrow={eyebrow}
        headline={text(hero.headline ?? clinic.tagline ?? clinic.name)}
        lede={text(hero.subheadline ?? clinic.description ?? "")}
        image={clinicPhoto("hero")}
        facts={facts}
        phone={clinic.phone}
        phoneHref={phoneHref}
      />

      <section
        id="services"
        aria-labelledby="services-heading"
        className="scroll-mt-24 py-16 sm:py-20 lg:py-24"
      >
        <div
          className={cn(
            "container-page grid gap-10 lg:gap-16",
            roomPhoto && "lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]",
          )}
        >
          <div>
            <p className="eyebrow">Services</p>
            <h2 id="services-heading" className="mt-3 text-[1.875rem] sm:text-[2.5rem]">
              Everyday care. Personal attention.
            </h2>
            <p className="mt-4 max-w-xl text-[1.0625rem] text-ink-700">
              Explore our care, then call us if you have a question. Online booking is also
              available.
            </p>
            <div className="mt-8">
              <ServicesList services={services.slice(0, 6)} />
            </div>
            {/* Always offered: the services page also lists which doctors offer each service. */}
            <Link href="/services" className={`${textLink} mt-4`}>
              All services <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          {roomPhoto ? (
            // Sticky on its own wrapper: next/image `fill` needs a relative parent.
            <div className="self-start lg:sticky lg:top-28">
              <PhotoFrame
                src={roomPhoto}
                alt="A calm, tidy consultation room"
                sizes="(min-width: 1024px) 45vw, 100vw"
                className="aspect-[4/3] rounded-photo lg:aspect-[4/5]"
              />
            </div>
          ) : null}
        </div>
      </section>

      <section aria-labelledby="doctors-heading" className="bg-sand-50/70 py-16 sm:py-20 lg:py-24">
        <div className="container-page">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <p className="eyebrow">Our doctors</p>
              <h2 id="doctors-heading" className="mt-3 text-[1.875rem] sm:text-[2.5rem]">
                People who take time to listen.
              </h2>
            </div>
            <Link href="/doctors" className={textLink}>
              {doctors.length === 1 ? "Full profile" : "All doctor profiles"}{" "}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <div className={cn("mt-10 grid gap-5", doctorGridClass(doctors.length))}>
            {doctors.map((doctor) => (
              <DoctorCard
                key={doctor.id}
                doctor={doctor}
                portrait={withPortraits}
                sample={sampleImages}
              />
            ))}
          </div>
        </div>
      </section>

      <AvailabilityPanel items={availability} phone={clinic.phone} phoneHref={phoneHref} />

      {about ? (
        <AboutSection
          heading={text(about.heading)}
          paragraphs={about.paragraphs.map(text)}
          facilities={about.facilities}
          image={clinicPhoto("about")}
        />
      ) : null}

      <HowItWorks confirmationNote={text("{confirmation}")} />

      {siteContent.testimonials.length > 0 ? (
        <Testimonials items={siteContent.testimonials} note={siteContent.testimonialsNote} />
      ) : null}

      {siteContent.faqs.length > 0 ? (
        <FaqSection
          items={siteContent.faqs.map((faq) => ({ ...faq, answer: text(faq.answer) }))}
          phone={clinic.phone}
        />
      ) : null}

      <LocationSection catalog={catalog} now={new Date(nowMs())} />

      <div className="bg-surface">
        <ClosingCta
          heading={text(siteContent.cta.heading)}
          text={text(siteContent.cta.text)}
          phone={clinic.phone}
          phoneHref={phoneHref}
        />
      </div>
    </>
  );
}
