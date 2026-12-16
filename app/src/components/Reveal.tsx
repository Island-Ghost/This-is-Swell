"use client";

import { useLayoutEffect, useRef, type ElementType } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const prefersStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Splits text into words that rise out of a blur, one after another
 * (Sanctum / Eternal style). `onLoad` plays immediately instead of on scroll.
 */
export function BlurWords({
  text,
  as: Tag = "span",
  className = "",
  onLoad = false,
  delay = 0,
  stagger = 0.06,
  accent,
}: {
  text: string;
  as?: ElementType;
  className?: string;
  onLoad?: boolean;
  delay?: number;
  stagger?: number;
  /** words (exact match) to tint */
  accent?: Record<string, string>;
}) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || prefersStill()) return;
    const words = el.querySelectorAll<HTMLElement>(".reveal-word");
    const ctx = gsap.context(() => {
      gsap.fromTo(
        words,
        { opacity: 0, filter: "blur(14px)", yPercent: 40 },
        {
          opacity: 1,
          filter: "blur(0px)",
          yPercent: 0,
          duration: 1.1,
          ease: "expo.out",
          stagger,
          delay,
          scrollTrigger: onLoad ? undefined : { trigger: el, start: "top 85%" },
        },
      );
    }, el);
    return () => ctx.revert();
  }, [onLoad, delay, stagger]);

  const lines = text.split("\n");
  return (
    <Tag ref={ref} className={className}>
      {lines.map((line, li) => (
        <span key={li} className="block">
          {line.split(" ").map((w, wi) => (
            <span key={wi} className="reveal-word" style={accent?.[w] ? { color: accent[w] } : undefined}>
              {w}
              {wi < line.split(" ").length - 1 ? " " : ""}
            </span>
          ))}
        </span>
      ))}
    </Tag>
  );
}

/** Fades and lifts children in when they scroll into view. */
export function FadeUp({
  children,
  className = "",
  delay = 0,
  y = 40,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || prefersStill()) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { opacity: 0, y },
        {
          opacity: 1,
          y: 0,
          duration: 1.2,
          ease: "expo.out",
          delay,
          scrollTrigger: { trigger: el, start: "top 88%" },
        },
      );
    }, el);
    return () => ctx.revert();
  }, [delay, y]);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
