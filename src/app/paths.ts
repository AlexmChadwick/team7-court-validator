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
  /** Filling out the petition. The old guided form until the new fill-out flow replaces it. */
  fill: "/check",
  /** Checking a filled-out petition. The old upload page until the new upload flow replaces it. */
  upload: "/upload",
} as const;

export const EFILING_URL = "https://www.in.gov/courts/help/efiling/protection-orders/";
