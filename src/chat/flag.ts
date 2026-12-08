/**
 * The chat UI is off unless the build sets VITE_HIDE_CHAT=false.
 * Unset, empty, and any other value keep it hidden.
 */
export function chatIsHidden(flag: string | undefined = import.meta.env.VITE_HIDE_CHAT): boolean {
  return flag !== "false";
}
