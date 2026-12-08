export const MAX_TIMER_DELAY_MS = 2_147_483_647;

/** Read a positive safe integer written in decimal, optionally with surrounding whitespace. */
export function positiveIntegerEnv(
  value: string | undefined,
  fallback: number,
  max = Number.MAX_SAFE_INTEGER,
): number {
  const trimmed = value?.trim();
  if (!trimmed || !/^[0-9]+$/.test(trimmed)) return fallback;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) && parsed > 0 && parsed <= max ? parsed : fallback;
}
