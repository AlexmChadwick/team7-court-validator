/** Every screen's address in one place, so a phase that replaces a screen changes one line. */
export const PATHS = {
  home: "/",
  welcome: "/welcome",
  welcomeSafety: "/welcome/safety",
  welcomeStart: "/welcome/start",
  help: "/help",
  words: "/words",
  about: "/about",
  /** The resource map. Still the old page (src/pages/MapPage.tsx). */
  map: "/map",
  /** Filling out the petition (src/app/fill). */
  fill: "/fill",
  /** Checking a filled-out petition (src/app/upload). */
  upload: "/upload",
} as const;

/** Checking a filled-out petition, in the order the screens come. */
export const UPLOAD_PATHS = {
  choose: "/upload",
  confirm: "/upload/confirm",
  all: "/upload/all",
  results: "/upload/results",
} as const;

/** Screens that come in a fixed order, so moving along them slides (src/app/page-motion.ts). */
export const SEQUENCES: readonly (readonly string[])[] = [
  [PATHS.welcome, PATHS.welcomeSafety, PATHS.welcomeStart],
  Object.values(UPLOAD_PATHS),
];

export const EFILING_URL = "https://www.in.gov/courts/help/efiling/protection-orders/";
