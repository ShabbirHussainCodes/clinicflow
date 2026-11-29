import { CalendarDays, Phone } from "lucide-react";

import { PhotoFrame } from "@/components/public/photo-frame";
import { ButtonLink, buttonClasses } from "@/components/ui/button";

/** A calm, call-first introduction. Online booking remains a secondary route. */
export function Hero({
  eyebrow,
  headline,
  lede,
  image,
  facts,
  phone,
  phoneHref,
}: {
  eyebrow: string;
  headline: string;
  lede: string;
  image: string | null;
  facts: string[];
  phone: string;
  phoneHref: string;
}) {
  return (
    <section aria-labelledby="hero-heading" className="overflow-hidden bg-[#f1f7f6]">
      <div className="container-page grid items-center gap-8 pb-12 pt-9 sm:pb-16 sm:pt-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16 lg:py-20">
        <div className="motion-safe:animate-fade-up">
          <p className="eyebrow">{eyebrow}</p>
          <h1
            id="hero-heading"
            className="mt-4 max-w-[11ch] font-[Georgia,serif] text-[2.65rem] font-normal leading-[1.08] tracking-[-0.035em] text-ink-900 sm:text-[3.6rem] lg:text-[4.35rem]"
          >
            {headline}
          </h1>
          {lede ? (
            <p className="mt-5 max-w-[33rem] text-base leading-relaxed text-ink-700 sm:text-lg">
              {lede}
            </p>
          ) : null}
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <a
              href={phoneHref}
              className={buttonClasses({
                size: "lg",
                className: "bg-brand-700 text-white hover:bg-brand-800",
              })}
            >
              <Phone className="size-5" aria-hidden="true" /> Call the clinic
              <span className="sr-only"> on {phone}</span>
            </a>
            <ButtonLink
              href="/book"
              size="lg"
              variant="secondary"
              icon={<CalendarDays className="size-5" aria-hidden="true" />}
            >
              Book online
            </ButtonLink>
          </div>
          {facts.length > 0 ? (
            <ul
              className="mt-8 hidden flex-wrap gap-x-5 gap-y-2 border-t border-sand-200 pt-5 text-sm font-semibold text-ink-700 lg:flex"
              aria-label="The clinic at a glance"
              data-testid="hero-facts"
            >
              {facts.map((fact) => (
                <li key={fact}>{fact}</li>
              ))}
            </ul>
          ) : null}
        </div>
        <div className="relative">
          {image ? (
            <PhotoFrame
              src={image}
              alt="A doctor speaking with a patient in a welcoming consultation room"
              sizes="(min-width: 1024px) 52vw, 100vw"
              priority
              unoptimized
              className="aspect-[4/3] rounded-photo shadow-raised lg:aspect-[5/4]"
              imageClassName="object-[50%_35%]"
            />
          ) : (
            <div
              className="aspect-[4/3] rounded-photo bg-sage-100 lg:aspect-[5/4]"
              aria-hidden="true"
            />
          )}
        </div>
        {facts.length > 0 ? (
          <ul
            className="flex flex-wrap gap-x-5 gap-y-2 border-t border-sand-200 pt-5 text-sm font-semibold text-ink-700 lg:hidden"
            aria-label="The clinic at a glance"
            data-testid="hero-facts-mobile"
          >
            {facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
