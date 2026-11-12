/** The site mark: a page with a check. Drawn for this tool, not taken from any seal. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 32 32"
      width="32"
      height="32"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="1" y="1" width="30" height="30" rx="8" fill="#112f4e" />
      <path d="M10 7.5h8.5l4.5 4.5v12.5H10z" fill="#ffffff" />
      <path d="M18.5 7.5V12H23" fill="none" stroke="#c9d6e3" strokeWidth="1.5" strokeLinejoin="round" />
      <path
        d="M13 18.2l2.4 2.4 4.6-5"
        fill="none"
        stroke="#005ea2"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
