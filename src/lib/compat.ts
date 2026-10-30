/**
 * Small, guarded polyfills so older browsers (Safari 15.0 to 17.3) can run pdf.js and the app.
 *
 * Every patch is installed only when the browser does not already have the feature, so modern
 * browsers keep their native versions. This file is imported first by src/main.tsx (page) and by
 * src/import/pdf-worker.ts (pdf.js worker), so it must not touch `window` or `document`.
 */

type AnyFn = (...args: never[]) => unknown;

function define(target: object | undefined, name: PropertyKey, value: unknown): void {
  if (!target || name in target) return;
  try {
    Object.defineProperty(target, name, { value, writable: true, configurable: true, enumerable: false });
  } catch {
    // A frozen or exotic object. Skip it; the caller fails the same way it would have before.
  }
}

/** Features that were missing before this file ran. Used only to word an error message. */
export const missingNativeFeatures: string[] = [];

function note(present: boolean, name: string): void {
  if (!present) missingNativeFeatures.push(name);
}

const g = globalThis as typeof globalThis & Record<string, unknown>;

note(typeof (Promise as { withResolvers?: AnyFn }).withResolvers === "function", "Promise.withResolvers");
note(typeof Array.prototype.at === "function", "Array.prototype.at");
note(typeof g.structuredClone === "function", "structuredClone");
note(typeof (Object as { hasOwn?: AnyFn }).hasOwn === "function", "Object.hasOwn");

// Promise.withResolvers (Safari 17.4)
define(Promise, "withResolvers", function withResolvers<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
});

// .at (Safari 15.4)
function at(this: ArrayLike<unknown>, index: number) {
  const length = this.length >>> 0;
  let i = Math.trunc(Number(index)) || 0;
  if (i < 0) i += length;
  return i < 0 || i >= length ? undefined : this[i];
}
const typedArrayProto = Object.getPrototypeOf(Int8Array.prototype) as object | undefined;
define(Array.prototype, "at", at);
define(typedArrayProto, "at", at);
define(String.prototype, "at", function stringAt(this: string, index: number) {
  return at.call(String(this), index);
});

// findLast / findLastIndex (Safari 15.4)
function findLastIndex(this: ArrayLike<unknown>, predicate: (v: unknown, i: number, o: unknown) => unknown, thisArg?: unknown) {
  for (let i = (this.length >>> 0) - 1; i >= 0; i -= 1) {
    if (predicate.call(thisArg, this[i], i, this)) return i;
  }
  return -1;
}
function findLast(this: ArrayLike<unknown>, predicate: (v: unknown, i: number, o: unknown) => unknown, thisArg?: unknown) {
  const i = findLastIndex.call(this, predicate, thisArg);
  return i === -1 ? undefined : this[i];
}
for (const proto of [Array.prototype, typedArrayProto]) {
  define(proto, "findLast", findLast);
  define(proto, "findLastIndex", findLastIndex);
}

// Object.hasOwn (Safari 15.4)
define(Object, "hasOwn", (object: object, key: PropertyKey) => Object.prototype.hasOwnProperty.call(object, key));

// structuredClone (Safari 15.4). Covers the plain data this app and pdf.js clone. Transfer lists
// are ignored, so buffers are copied instead of moved.
function cloneValue(value: unknown, seen: Map<unknown, unknown>): unknown {
  if (typeof value !== "object" || value === null) {
    if (typeof value === "function" || typeof value === "symbol") {
      throw new DOMException("The object can not be cloned.", "DataCloneError");
    }
    return value;
  }
  if (seen.has(value)) return seen.get(value);
  if (value instanceof Date) return new Date(value.getTime());
  if (value instanceof RegExp) return new RegExp(value.source, value.flags);
  if (value instanceof ArrayBuffer) {
    const copy = value.slice(0);
    seen.set(value, copy);
    return copy;
  }
  if (ArrayBuffer.isView(value)) {
    const view = value as ArrayBufferView & { length?: number; constructor: new (...args: unknown[]) => unknown };
    const buffer = cloneValue(view.buffer, seen) as ArrayBuffer;
    const copy =
      value instanceof DataView
        ? new DataView(buffer, value.byteOffset, value.byteLength)
        : new view.constructor(buffer, view.byteOffset, view.length);
    seen.set(value, copy);
    return copy;
  }
  if (value instanceof Map) {
    const copy = new Map();
    seen.set(value, copy);
    value.forEach((v, k) => copy.set(cloneValue(k, seen), cloneValue(v, seen)));
    return copy;
  }
  if (value instanceof Set) {
    const copy = new Set();
    seen.set(value, copy);
    value.forEach((v) => copy.add(cloneValue(v, seen)));
    return copy;
  }
  if (typeof Blob !== "undefined" && value instanceof Blob) return value;
  if (value instanceof Error) {
    const copy = new (value.constructor as ErrorConstructor)(value.message);
    seen.set(value, copy);
    copy.name = value.name;
    if (value.stack) copy.stack = value.stack;
    return copy;
  }
  const copy = (Array.isArray(value) ? [] : {}) as Record<PropertyKey, unknown>;
  seen.set(value, copy);
  for (const key of Object.keys(value)) {
    copy[key] = cloneValue((value as Record<string, unknown>)[key], seen);
  }
  return copy;
}
define(globalThis, "structuredClone", (value: unknown) => cloneValue(value, new Map()));

// ArrayBuffer transfer (Safari 17.4). Copies instead of detaching, which is fine for callers
// that only read the result.
function transfer(this: ArrayBuffer, newLength?: number) {
  const length = newLength === undefined ? this.byteLength : Math.max(0, Math.trunc(Number(newLength)) || 0);
  if (length <= this.byteLength) return this.slice(0, length);
  const copy = new Uint8Array(length);
  copy.set(new Uint8Array(this));
  return copy.buffer;
}
define(ArrayBuffer.prototype, "transfer", transfer);
define(ArrayBuffer.prototype, "transferToFixedLength", transfer);

// Response.bytes / Blob.bytes (Safari 18)
async function bytes(this: { arrayBuffer: () => Promise<ArrayBuffer> }) {
  return new Uint8Array(await this.arrayBuffer());
}
if (typeof Response !== "undefined") define(Response.prototype, "bytes", bytes);
if (typeof Blob !== "undefined") define(Blob.prototype, "bytes", bytes);

// ReadableStream async iteration (`for await (const chunk of stream)`), missing in older Safari.
if (typeof ReadableStream !== "undefined") {
  const values = function values(this: ReadableStream, options?: { preventCancel?: boolean }) {
    const reader = this.getReader();
    const preventCancel = Boolean(options?.preventCancel);
    return {
      next: () => reader.read().then((r) => (r.done ? (reader.releaseLock(), { done: true, value: undefined }) : r)),
      async return(value?: unknown) {
        if (!preventCancel) await reader.cancel(value).catch(() => undefined);
        reader.releaseLock();
        return { done: true, value };
      },
      [Symbol.asyncIterator]() {
        return this;
      },
    };
  };
  define(ReadableStream.prototype, "values", values);
  define(ReadableStream.prototype, Symbol.asyncIterator, values);
}

// AbortSignal.any / AbortSignal.timeout (Safari 17.4 / 16)
if (typeof AbortSignal !== "undefined" && typeof AbortController !== "undefined") {
  define(AbortSignal, "any", (signals: AbortSignal[]) => {
    const controller = new AbortController();
    for (const signal of signals) {
      if (signal.aborted) {
        controller.abort((signal as { reason?: unknown }).reason);
        return controller.signal;
      }
      signal.addEventListener("abort", () => controller.abort((signal as { reason?: unknown }).reason), {
        once: true,
      });
    }
    return controller.signal;
  });
  define(AbortSignal, "timeout", (ms: number) => {
    const controller = new AbortController();
    setTimeout(() => controller.abort(new DOMException("The operation timed out.", "TimeoutError")), ms);
    return controller.signal;
  });
}

// crypto.randomUUID (Safari 15.4)
const cryptoObject = g.crypto as Crypto | undefined;
if (cryptoObject && typeof cryptoObject.getRandomValues === "function") {
  define(cryptoObject, "randomUUID", () => {
    const b = cryptoObject.getRandomValues(new Uint8Array(16));
    b[6] = ((b[6] ?? 0) & 0x0f) | 0x40;
    b[8] = ((b[8] ?? 0) & 0x3f) | 0x80;
    const hex = Array.from(b, (n) => n.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  });
}

function supportsLookbehind(): boolean {
  try {
    new RegExp("(?<!a)b");
    return true;
  } catch {
    return false;
  }
}
note(supportsLookbehind(), "RegExp lookbehind");

/**
 * True when this browser is older than about Safari 16.4 / Chrome 91 / Firefox 89. Reading a
 * text PDF still works there, but OCR and the on-device redaction model may not.
 */
export function isOlderBrowser(): boolean {
  return missingNativeFeatures.length > 0;
}
