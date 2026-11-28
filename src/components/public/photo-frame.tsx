import Image from "next/image";

import { cn } from "@/lib/cn";

/**
 * A photograph with fixed proportions (so nothing jumps while it loads) and, on the demo site, a
 * visible "Sample image" label: the demo pictures are generated stand-ins that a real clinic
 * replaces with its own photographs before launch (see public/ASSETS.md).
 */
export function PhotoFrame({
  src,
  alt,
  sizes,
  sample,
  priority = false,
  className,
  imageClassName,
  label = "Sample image",
}: {
  src: string;
  alt: string;
  sizes: string;
  sample: boolean;
  priority?: boolean;
  className?: string;
  imageClassName?: string;
  label?: string;
}) {
  return (
    <div className={cn("relative overflow-hidden bg-sand-100", className)}>
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        preload={priority}
        loading={priority ? undefined : "lazy"}
        className={cn("object-cover", imageClassName)}
      />
      {sample ? (
        <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-ink-900 shadow-card">
          {label}
        </span>
      ) : null}
    </div>
  );
}
