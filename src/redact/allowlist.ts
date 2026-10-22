import type { AllowlistOptions } from "@nationaldesignstudio/rampart-edge";

/** Public names and numbers this app itself prints. Not petitioner data. */
export const PUBLIC_ALLOWLIST: AllowlistOptions = {
  names: [
    "Indiana Coalition Against Domestic Violence",
    "Indiana Judicial Branch",
    "Indiana Supreme Court",
    "Office of Judicial Administration",
    "Indiana Office of Court Services",
    "Address Confidentiality Program",
    "National Weather Service",
  ],
  phones: ["1-800-332-7385", "1-800-321-1907", "317-232-4747"],
};

export const PUBLIC_PHRASES: readonly string[] = [
  ...PUBLIC_ALLOWLIST.names!,
  ...PUBLIC_ALLOWLIST.phones!,
  "911",
  "confidential@atg.state.in.us",
];
