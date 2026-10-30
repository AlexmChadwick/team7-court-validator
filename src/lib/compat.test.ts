import { describe, expect, it } from "vitest";

// Simulates Safari 15.3 by deleting the newer built-ins, then loads compat.ts fresh.
describe("compat polyfills", () => {
  it("fills in what Safari 15.3 lacks and leaves native versions alone", async () => {
    const saved = {
      withResolvers: Object.getOwnPropertyDescriptor(Promise, "withResolvers"),
      at: Object.getOwnPropertyDescriptor(Array.prototype, "at"),
      findLast: Object.getOwnPropertyDescriptor(Array.prototype, "findLast"),
      hasOwn: Object.getOwnPropertyDescriptor(Object, "hasOwn"),
      structuredClone: Object.getOwnPropertyDescriptor(globalThis, "structuredClone"),
    };
    const nativeSlice = Array.prototype.slice;
    try {
      delete (Promise as { withResolvers?: unknown }).withResolvers;
      delete (Array.prototype as { at?: unknown }).at;
      delete (Array.prototype as { findLast?: unknown }).findLast;
      delete (Object as { hasOwn?: unknown }).hasOwn;
      delete (globalThis as { structuredClone?: unknown }).structuredClone;
      const { vi } = await import("vitest");
      vi.resetModules();
      const compat = await import("./compat");
      expect(compat.isOlderBrowser()).toBe(true);
      expect(compat.missingNativeFeatures).toContain("Promise.withResolvers");

      const { promise, resolve } = (Promise as unknown as { withResolvers: <T>() => { promise: Promise<T>; resolve: (v: T) => void } }).withResolvers<number>();
      resolve(7);
      await expect(promise).resolves.toBe(7);
      expect([1, 2, 3].at(-1)).toBe(3);
      const findLast = (Array.prototype as unknown as { findLast: (this: number[], f: (n: number) => boolean) => number | undefined }).findLast;
      expect(findLast.call([1, 2, 3, 4], (n) => n % 2 === 1)).toBe(3);
      expect(Object.hasOwn({ a: 1 }, "a")).toBe(true);
      const source = { d: new Date(0), m: new Map([["k", [1, 2]]]), u: new Uint8Array([1, 2]) };
      const copy = structuredClone(source);
      expect(copy).toEqual(source);
      expect(copy.m.get("k")).not.toBe(source.m.get("k"));
      expect(Object.keys(Array.prototype)).not.toContain("at");
      expect(Array.prototype.slice).toBe(nativeSlice);
    } finally {
      for (const [key, target] of [
        ["withResolvers", Promise],
        ["at", Array.prototype],
        ["findLast", Array.prototype],
        ["hasOwn", Object],
        ["structuredClone", globalThis],
      ] as const) {
        const descriptor = saved[key];
        if (descriptor) Object.defineProperty(target, key, descriptor);
      }
    }
  });
});
