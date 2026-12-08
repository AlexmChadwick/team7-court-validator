import type { ReactNode } from "react";

/** Icons are decoration: whatever they mean is always also said in text next to them. */
interface IconProps {
  className?: string;
  size?: number;
}

function Svg({ size = 24, className, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export function LogoMark({ size = 36, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" className={className} aria-hidden="true" focusable="false">
      <rect width="36" height="36" rx="11" fill="#23667A" />
      <path d="M11 18.5l4.5 4.5L25 13.5" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Filled circle with a check: a finished section, or an answer that reads clearly. */
export function DoneIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="10" fill="#23667A" />
      <path d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Filled circle with "!". Problem tone (red) for what a judge may deny, attention tone (teal) for the rest. */
export function AlertIcon({ size = 24, className, tone = "problem" }: IconProps & { tone?: "problem" | "attention" | "soft" }) {
  const fill = tone === "problem" ? "#8C1D18" : tone === "attention" ? "#1A5566" : "#FFDAD6";
  const mark = tone === "soft" ? "#8C1D18" : "#FFFFFF";
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="10" fill={fill} />
      <path d="M12 7v6" stroke={mark} strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="12" cy="16.5" r="1.4" fill={mark} />
    </svg>
  );
}

export function CurrentIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="9" fill="none" stroke="#23667A" strokeWidth="2.4" />
      <circle cx="12" cy="12" r="4" fill="#23667A" />
    </svg>
  );
}

export function TodoIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="9" fill="none" stroke="#6F7A7E" strokeWidth="2" />
    </svg>
  );
}

export function ChevronIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M9 6l6 6-6 6" strokeWidth={2.4} />
    </Svg>
  );
}

export function ArrowIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </Svg>
  );
}

export function ExternalIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
    </Svg>
  );
}

export function PencilIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 20h4L19 9a2.1 2.1 0 0 0-4-4L4 16v4z" strokeWidth={1.5} />
      <path d="M13.5 6.5l4 4" strokeWidth={1.5} />
    </Svg>
  );
}

export function DocumentCheckIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" strokeWidth={1.5} />
      <path d="M14 3v5h5M9.5 14.5l2 2 4-4.5" strokeWidth={1.5} />
    </Svg>
  );
}

export function UploadIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" strokeWidth={1.5} />
      <path d="M14 3v5h5M12.5 18v-6M10 14.5l2.5-2.5 2.5 2.5" strokeWidth={1.5} />
    </Svg>
  );
}

export function TabIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="M3 9h18" />
    </Svg>
  );
}

export function ShieldIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z" />
    </Svg>
  );
}

export function ClockIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4l3 2" />
    </Svg>
  );
}

export function PersonIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 18c0-3 3-5 7-5s7 2 7 5" />
      <circle cx="12" cy="8" r="3.5" />
    </Svg>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M6 6l12 12M18 6L6 18" strokeWidth={2.4} />
    </Svg>
  );
}

export function ListIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" strokeWidth={2.4} />
    </Svg>
  );
}
