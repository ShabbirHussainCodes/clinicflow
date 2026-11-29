import Image from "next/image";

import { cn } from "@/lib/cn";

/**
 * A photograph with fixed proportions, so nothing jumps while it loads. On the demo site the
 * notice strip at the top of every page says the photos are sample images (see public/ASSETS.md);
 * the photos themselves carry no label (owner decision, 28 November 2026).
 */
export function PhotoFrame({
  src,
  alt,
  sizes,
  priority = false,
  className,
  imageClassName,
  unoptimized = false,
}: {
  src: string;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
  imageClassName?: string;
  unoptimized?: boolean;
}) {
  return (
    <div className={cn("relative overflow-hidden bg-sand-100", className)}>
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        preload={priority}
        unoptimized={unoptimized}
        loading={priority ? undefined : "lazy"}
        className={cn("object-cover", imageClassName)}
      />
    </div>
  );
}
