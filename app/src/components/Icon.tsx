/**
 * The app's icon set. 24px grid, 1.8 stroke, round caps, and a soft duotone
 * fill (`currentColor` at low opacity) so icons sit with the chunky display type.
 */
import type { SVGProps } from "react";

export type IconName =
  | "arrow-right"
  | "arrow-up-right"
  | "shield"
  | "bolt"
  | "clock"
  | "wallet"
  | "check"
  | "plus"
  | "spark"
  | "person"
  | "copy"
  | "star"
  | "close"
  | "drop"
  | "refresh"
  | "chevron-down"
  | "calendar"
  | "door"
  | "hidden"
  | "pause"
  | "play";

const T = { fill: "currentColor", fillOpacity: 0.16, stroke: "none" } as const;

const paths: Record<IconName, React.ReactNode> = {
  "arrow-right": (
    <>
      <path d="M4.5 12h14" />
      <path d="M13 6.5 18.5 12 13 17.5" />
    </>
  ),
  "arrow-up-right": (
    <>
      <path d="M7 17 17 7" />
      <path d="M8.5 7H17v8.5" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3.2 19 6v5.6c0 4.3-3 7.7-7 9.2-4-1.5-7-4.9-7-9.2V6l7-2.8Z" {...T} />
      <path d="M12 3.2 19 6v5.6c0 4.3-3 7.7-7 9.2-4-1.5-7-4.9-7-9.2V6l7-2.8Z" />
      <path d="m8.8 12.2 2.2 2.2 4.3-4.6" />
    </>
  ),
  bolt: (
    <>
      <path d="M13.2 2.8 5.5 13.4h6l-1 7.8 8-10.8h-6l.7-7.6Z" {...T} />
      <path d="M13.2 2.8 5.5 13.4h6l-1 7.8 8-10.8h-6l.7-7.6Z" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" {...T} />
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  wallet: (
    <>
      <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H17v3" />
      <rect x="4" y="8" width="16.5" height="11" rx="3" {...T} />
      <rect x="4" y="8" width="16.5" height="11" rx="3" />
      <circle cx="16.3" cy="13.5" r="1.2" fill="currentColor" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  plus: (
    <>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </>
  ),
  spark: (
    <>
      <path d="M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7Z" {...T} />
      <path d="M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7Z" />
      <path d="M19 17v4M17 19h4" />
    </>
  ),
  person: (
    <>
      <circle cx="12" cy="8" r="3.6" {...T} />
      <circle cx="12" cy="8" r="3.6" />
      <path d="M4.8 20c.8-3.7 3.6-5.6 7.2-5.6s6.4 1.9 7.2 5.6" />
    </>
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11" height="11" rx="3" {...T} />
      <rect x="8.5" y="8.5" width="11" height="11" rx="3" />
      <path d="M15.5 5.5A2 2 0 0 0 13.5 4.5h-6a3 3 0 0 0-3 3v6a2 2 0 0 0 1 2" />
    </>
  ),
  star: (
    <>
      <path d="m12 3.5 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8L12 3.5Z" {...T} />
      <path d="m12 3.5 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8L12 3.5Z" />
    </>
  ),
  close: (
    <>
      <path d="m6 6 12 12" />
      <path d="M18 6 6 18" />
    </>
  ),
  drop: (
    <>
      <path d="M12 3.5c3.4 4 5.5 7.1 5.5 10a5.5 5.5 0 0 1-11 0c0-2.9 2.1-6 5.5-10Z" {...T} />
      <path d="M12 3.5c3.4 4 5.5 7.1 5.5 10a5.5 5.5 0 0 1-11 0c0-2.9 2.1-6 5.5-10Z" />
      <path d="M9.6 14.2a2.6 2.6 0 0 0 2.4 2.3" />
    </>
  ),
  refresh: (
    <>
      <path d="M19.5 12a7.5 7.5 0 1 1-2.4-5.5" />
      <path d="M19.5 4.5v4.2h-4.2" />
    </>
  ),
  "chevron-down": <path d="m6.5 9.5 5.5 5.5 5.5-5.5" />,
  calendar: (
    <>
      <rect x="4" y="5.5" width="16" height="14.5" rx="3.5" {...T} />
      <rect x="4" y="5.5" width="16" height="14.5" rx="3.5" />
      <path d="M8 3.5v4M16 3.5v4M4 10.5h16" />
    </>
  ),
  door: (
    <>
      <path d="M6 20.5V5a1.5 1.5 0 0 1 1.5-1.5h9A1.5 1.5 0 0 1 18 5v15.5" {...T} />
      <path d="M6 20.5V5a1.5 1.5 0 0 1 1.5-1.5h9A1.5 1.5 0 0 1 18 5v15.5M4 20.5h16" />
      <circle cx="14.6" cy="12.5" r="1" fill="currentColor" />
    </>
  ),
  hidden: (
    <>
      <path d="M3 12c2.2-4 5.3-6 9-6s6.800 2 9 6c-2.200 4-5.300 6-9 6s-6.800-2-9-6Z" {...T} />
      <path d="M3 12c2.2-4 5.3-6 9-6s6.800 2 9 6c-2.200 4-5.300 6-9 6s-6.800-2-9-6Z" />
      <path d="M5 19 19 5" />
    </>
  ),
  pause: (
    <>
      <path d="M8.500 5.500v13" />
      <path d="M15.500 5.500v13" />
    </>
  ),
  play: (
    <>
      <path d="M8 5.200v13.600L18.800 12 8 5.200Z" {...T} />
      <path d="M8 5.200v13.600L18.800 12 8 5.200Z" />
    </>
  ),
};

export function Icon({
  name,
  size = 20,
  ...rest
}: { name: IconName; size?: number } & Omit<SVGProps<SVGSVGElement>, "name">) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {paths[name]}
    </svg>
  );
}

/** The Noct402 mark: a coin with a crescent of it in shadow. */
export function Logo({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="13" fill="currentColor" />
      <path d="M16 6a10 10 0 1 0 10 10A7.500 7.500 0 0 1 16 6Z" fill="#F4A73B" />
    </svg>
  );
}
