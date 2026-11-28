"use client";

import { useEffect, useId, useRef, useState } from "react";

import { cn } from "@/lib/cn";

/**
 * Decorative blue/aqua loops at the edge of the hero photo. The static drawing is part of the server
 * HTML, so the page looks finished before (or without) any JavaScript. On larger screens without a
 * reduced-motion preference, a small Three.js scene is loaded afterwards and fades in over it.
 * Phones, reduced motion, missing WebGL and any error keep the static drawing.
 */
export function HeroSculpture({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [allowed, setAllowed] = useState(false);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const large = window.matchMedia("(min-width: 768px)").matches;
    if (reduce || !large) return;
    try {
      const probe = document.createElement("canvas");
      if (!(probe.getContext("webgl2") ?? probe.getContext("webgl"))) return;
    } catch {
      return;
    }
    // Wait until the browser is idle so the 3D never competes with the page's own loading.
    // Safari has no requestIdleCallback: fall back to a short timer.
    const hasIdle = typeof window.requestIdleCallback === "function";
    const idle = hasIdle
      ? window.requestIdleCallback(() => setAllowed(true), { timeout: 2500 })
      : globalThis.setTimeout(() => setAllowed(true), 1200);
    return () => {
      if (hasIdle) window.cancelIdleCallback(idle as number);
      else globalThis.clearTimeout(idle);
    };
  }, []);

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    let dispose: (() => void) | null = null;
    import("./sculpture-scene")
      .then(({ mountSculpture }) => {
        const canvas = canvasRef.current;
        if (cancelled || !canvas) return;
        const handle = mountSculpture(canvas, () => setLive(true));
        dispose = () => handle.dispose();
      })
      .catch(() => {
        // Keep the static drawing.
      });
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, [allowed]);

  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none select-none", className)}
      data-testid="hero-sculpture"
      data-live={live ? "true" : "false"}
    >
      <StaticLoops
        className={cn(
          "absolute inset-0 size-full transition-opacity duration-700",
          live && "opacity-0",
        )}
      />
      {allowed ? (
        <canvas
          ref={canvasRef}
          className={cn(
            "absolute inset-0 size-full opacity-0 transition-opacity duration-700",
            live && "opacity-100",
          )}
        />
      ) : null}
    </div>
  );
}

/** A drawn version of the same two loops, used before and instead of the 3D scene. */
function StaticLoops({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 240 200" className={className} focusable="false">
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6a8ff0" />
          <stop offset="0.55" stopColor="#2457e6" />
          <stop offset="1" stopColor="#14306e" />
        </linearGradient>
        <linearGradient id={`${id}a`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e6faf6" />
          <stop offset="0.5" stopColor="#9fe3d9" />
          <stop offset="1" stopColor="#5cc2b4" />
        </linearGradient>
        <clipPath id={`${id}c`}>
          <rect x="120" y="0" width="120" height="96" />
        </clipPath>
      </defs>
      {/* aqua loop behind */}
      <ellipse
        cx="150"
        cy="92"
        rx="58"
        ry="70"
        transform="rotate(28 150 92)"
        fill="none"
        stroke={`url(#${id}a)`}
        strokeWidth="30"
        opacity="0.92"
      />
      {/* blue loop */}
      <ellipse
        cx="92"
        cy="112"
        rx="64"
        ry="52"
        transform="rotate(-18 92 112)"
        fill="none"
        stroke={`url(#${id}b)`}
        strokeWidth="32"
      />
      {/* the aqua loop passes in front of the blue one at the top crossing */}
      <g clipPath={`url(#${id}c)`}>
        <ellipse
          cx="150"
          cy="92"
          rx="58"
          ry="70"
          transform="rotate(28 150 92)"
          fill="none"
          stroke={`url(#${id}a)`}
          strokeWidth="30"
          opacity="0.92"
        />
      </g>
      {/* soft highlights */}
      <path
        d="M44 92 C 56 70, 90 58, 118 62"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.35"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M128 40 C 140 30, 164 28, 178 40"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.55"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  );
}
