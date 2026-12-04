import { CalendarCheck, Clock, Stethoscope } from "lucide-react";

const STEPS = [
  {
    Icon: Stethoscope,
    title: "Choose a service and doctor",
    text: "See who offers what you need and when they are in the clinic.",
  },
  {
    Icon: Clock,
    title: "Choose a free time",
    text: "Only free times are shown. The time you pick is reserved for you straight away.",
  },
  {
    Icon: CalendarCheck,
    title: "Get your booking reference",
    text: "Enter your name and mobile number and your reference appears on screen at once.",
  },
] as const;

/** The booking process in three plain steps. Information only: the steps are not links. */
export function HowItWorks({ confirmationNote }: { confirmationNote: string }) {
  return (
    <section aria-labelledby="how-heading" className="bg-sage-100/60 py-12 sm:py-20">
      <div className="container-page">
        <div className="max-w-2xl">
          <p className="eyebrow">How booking works</p>
          <h2 id="how-heading" className="mt-3 text-[1.875rem] sm:text-[2.5rem]">
            Three steps, about a minute
          </h2>
          <p className="mt-4 text-[1.0625rem] text-ink-700">
            Book online and your time is reserved. {confirmationNote}
          </p>
        </div>
        <ol className="mt-10 grid gap-4 md:grid-cols-3">
          {STEPS.map(({ Icon, title, text }, index) => (
            <li key={title} className="rounded-lg bg-surface p-6 shadow-card">
              <div className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="text-sm font-bold tabular-nums text-ink-500">
                  Step {index + 1}
                </span>
              </div>
              <h3 className="mt-4 text-lg font-semibold tracking-normal">{title}</h3>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-700">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
