import { Check } from "lucide-react";

import { PhotoFrame } from "@/components/public/photo-frame";
import { cn } from "@/lib/cn";

/**
 * "The clinic": a welcoming reception photo beside a short story and the facilities the clinic has
 * confirmed. Without `public/clinic/about.*` the text spans the section on its own.
 */
export function AboutSection({
  heading,
  paragraphs,
  facilities,
  image,
  sampleImages,
}: {
  heading: string;
  paragraphs: string[];
  facilities: string[];
  image: string | null;
  sampleImages: boolean;
}) {
  return (
    <section
      id="about"
      aria-labelledby="about-heading"
      className="scroll-mt-24 py-16 sm:py-20 lg:py-24"
    >
      <div
        className={cn(
          "container-page grid items-center gap-10 lg:gap-16",
          image && "lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]",
        )}
      >
        {image ? (
          <PhotoFrame
            src={image}
            alt="The clinic's reception and waiting area"
            sizes="(min-width: 1024px) 50vw, 100vw"
            sample={sampleImages}
            className="aspect-[16/10] rounded-photo"
          />
        ) : null}

        <div>
          <p className="eyebrow">The clinic</p>
          <h2 id="about-heading" className="mt-3 text-[1.875rem] sm:text-[2.5rem]">
            {heading}
          </h2>
          <div className="mt-5 max-w-[38rem] space-y-4 text-[1.0625rem] leading-[1.7] text-ink-700">
            {paragraphs.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>
          {facilities.length > 0 ? (
            <ul className="mt-7 grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {facilities.map((item) => (
                <li key={item} className="flex gap-3 text-[0.9375rem] text-ink-900">
                  <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-sage-100">
                    <Check className="size-3.5 text-sage-700" aria-hidden="true" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </section>
  );
}
