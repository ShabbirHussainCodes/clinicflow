import { CalendarCheck, Phone } from "lucide-react";

import { HeroSculpture } from "@/components/public/hero-sculpture";
import { PhotoFrame } from "@/components/public/photo-frame";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/cn";

/**
 * The top of the home page: headline and the two main actions on the left, a large clinic photo
 * on the right with the decorative 3D loops at its edge. Without `public/clinic/hero.*` the photo
 * place becomes a soft aqua panel, so a clinic without photographs still gets a finished page.
 * On phones the order is copy, buttons, photo; the live availability follows the hero.
 */
export function Hero({
  eyebrow,
  headline,
  lede,
  image,
  sampleImages,
  facts,
  phone,
  phoneHref,
}: {
  eyebrow: string;
  headline: string;
  lede: string;
  image: string | null;
  sampleImages: boolean;
  /** Short counts computed from the clinic's own data, e.g. "4 doctors". */
  facts: string[];
  phone: string;
  phoneHref: string;
}) {
  return (
    <section aria-labelledby="hero-heading" className="overflow-hidden">
      <div className="container-page grid items-center gap-8 pb-10 pt-8 sm:pb-14 sm:pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:gap-14 lg:pb-20 lg:pt-14">
        <div className="motion-safe:animate-fade-up">
          <p className="eyebrow">{eyebrow}</p>
          <h1
            id="hero-heading"
            className="mt-4 text-[2.25rem] font-bold leading-[1.06] tracking-[-0.03em] text-ink-900 sm:text-[3.25rem] lg:text-[4rem]"
          >
            {headline}
          </h1>
          {lede ? (
            <p className="mt-5 max-w-[34rem] text-[1.0625rem] leading-relaxed text-ink-700 sm:text-lg">
              {lede}
            </p>
          ) : null}
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <ButtonLink
              href="/book"
              size="lg"
              icon={<CalendarCheck className="size-5" aria-hidden="true" />}
            >
              Book an appointment
            </ButtonLink>
            <ButtonLink href="/doctors" size="lg" variant="secondary">
              Meet our doctors
            </ButtonLink>
          </div>
          <p className="mt-4 text-sm text-ink-500">
            No account needed. We only ask for your name and mobile number.
            {/* Phones and tablets have Call pinned to the bottom of the screen instead. */}
            <a
              href={phoneHref}
              className="ml-1 inline-flex items-center gap-1 rounded-xs font-semibold text-brand-700 underline-offset-4 hover:text-brand-800 hover:underline max-lg:hidden"
            >
              <Phone className="size-3.5" aria-hidden="true" />
              Call the clinic
              <span className="sr-only">on {phone}</span>
            </a>
          </p>
          {facts.length > 0 ? (
            <ul
              className="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-t border-sand-200 pt-5 text-[0.9375rem] font-semibold text-ink-700"
              aria-label="The clinic at a glance"
              data-testid="hero-facts"
            >
              {facts.map((fact) => (
                <li key={fact} className="flex items-center gap-2">
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-sage-500" />
                  {fact}
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="relative">
          {image ? (
            <PhotoFrame
              src={image}
              alt="A doctor listening to a patient in a consultation room"
              sizes="(min-width: 1024px) 52vw, 100vw"
              sample={sampleImages}
              priority
              className="aspect-[4/3] rounded-photo lg:aspect-[5/4]"
              imageClassName="object-[60%_30%]"
            />
          ) : (
            <div
              className="aspect-[4/3] rounded-photo bg-[radial-gradient(120%_90%_at_80%_10%,var(--color-brand-50),transparent_60%),linear-gradient(160deg,var(--color-sage-100),var(--color-sand-50))] lg:aspect-[5/4]"
              aria-hidden="true"
            />
          )}

          <HeroSculpture
            className={cn(
              "absolute",
              image
                ? "-bottom-6 -left-4 h-28 w-32 sm:-bottom-8 sm:-left-8 sm:h-40 sm:w-48 lg:-left-14 lg:h-48 lg:w-56"
                : "inset-x-[12%] top-[10%] bottom-[24%]",
            )}
          />

          {/* Decorative message, not a booking confirmation or a link. */}
          <div className="absolute bottom-4 right-4 max-w-[15rem] rounded-md bg-white/95 px-4 py-3 shadow-raised max-sm:hidden">
            <p className="font-semibold text-ink-900">A simpler way to book</p>
            <p className="text-sm text-ink-500">Choose your doctor. Find your time.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
