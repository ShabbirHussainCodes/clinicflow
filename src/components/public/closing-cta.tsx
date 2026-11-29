import { ButtonLink, buttonClasses } from "@/components/ui/button";

export function ClosingCta({
  heading,
  text,
  phone,
  phoneHref,
}: {
  heading: string;
  text: string;
  phone: string;
  phoneHref: string;
}) {
  return (
    <section aria-labelledby="cta-heading" className="container-page pb-16 sm:pb-20">
      <div className="flex flex-col gap-8 rounded-lg bg-ink-900 px-6 py-10 text-white sm:px-10 sm:py-12 lg:flex-row lg:items-center lg:justify-between lg:gap-12 lg:px-14">
        <div className="max-w-xl">
          <h2 id="cta-heading" className="text-[1.875rem] text-white sm:text-[2.5rem]">
            {heading}
          </h2>
          <p className="mt-3 text-lg text-sand-100">{text}</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <a href={phoneHref} className={buttonClasses({ variant: "light", size: "lg" })}>
            <span className="tabular-nums">Call {phone}</span>
          </a>
          <ButtonLink href="/book" size="lg" variant="outline-light">
            Book online
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
