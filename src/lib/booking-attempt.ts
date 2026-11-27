/**
 * Browser-side bookkeeping for one booking attempt (see supabase migration
 * 20261127130000_booking_attempts.sql for the database contract).
 *
 * Only the attempt ID and its creation time are kept, in sessionStorage of the tab that made the
 * request, so a reload can still find out whether the booking was saved. No patient details are
 * ever written to browser storage. The ID is a short-lived secret: keep it out of URLs and logs.
 */

export interface StoredAttempt {
  id: string;
  createdAt: number;
}

export const ATTEMPT_STORAGE_KEY = "clinicflow:booking-attempt";

/** Slightly shorter than the database's 24-hour window, so the server never sees a stale ID. */
export const ATTEMPT_TTL_MS = 23 * 60 * 60 * 1000;

type KeyValueStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** A random version-4 UUID. Uses getRandomValues, which also works outside secure contexts. */
export function randomAttemptId(cryptoImpl: Pick<Crypto, "getRandomValues"> = crypto): string {
  const bytes = cryptoImpl.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function createAttempt(now: number = Date.now()): StoredAttempt {
  return { id: randomAttemptId(), createdAt: now };
}

export function isAttemptExpired(attempt: StoredAttempt, now: number = Date.now()): boolean {
  return now - attempt.createdAt >= ATTEMPT_TTL_MS || attempt.createdAt > now + 60_000;
}

function defaultStore(): KeyValueStore | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null; // storage blocked (privacy mode, sandboxed frame)
  }
}

export function readAttempt(store: KeyValueStore | null = defaultStore()): StoredAttempt | null {
  if (!store) return null;
  try {
    const raw = store.getItem(ATTEMPT_STORAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<StoredAttempt>;
    if (
      typeof value.id === "string" &&
      UUID_RE.test(value.id) &&
      Number.isFinite(value.createdAt)
    ) {
      return { id: value.id, createdAt: Number(value.createdAt) };
    }
    store.removeItem(ATTEMPT_STORAGE_KEY);
    return null;
  } catch {
    return null;
  }
}

export function saveAttempt(
  attempt: StoredAttempt,
  store: KeyValueStore | null = defaultStore(),
): void {
  try {
    store?.setItem(
      ATTEMPT_STORAGE_KEY,
      JSON.stringify({ id: attempt.id, createdAt: attempt.createdAt }),
    );
  } catch {
    // Without storage the attempt still lives in memory for retries on this page.
  }
}

export function clearAttempt(store: KeyValueStore | null = defaultStore()): void {
  try {
    store?.removeItem(ATTEMPT_STORAGE_KEY);
  } catch {
    // Nothing to clear.
  }
}

/**
 * What the browser does with the current attempt ID after the server answers.
 *
 * - `uncertain`: keep it, the request may have been saved.
 * - success, or an answer that settles this attempt for good (`attempt_conflict`,
 *   `attempt_expired`): forget it.
 * - any other refusal (taken slot, rate limit, validation...): that request booked nothing. If an
 *   EARLIER send of the same attempt was uncertain, it may still have been saved, so the ID is kept
 *   and the next confirmation resends it (the database then returns that booking instead of making
 *   a second one). Otherwise it is forgotten and the next confirmation is a new attempt.
 */
export function attemptAfterResult(
  result: { ok: true } | { ok: false; code: string },
  wasUncertain: boolean,
): "keep" | "forget" {
  if (result.ok) return "forget";
  if (result.code === "uncertain") return "keep";
  if (result.code === "attempt_conflict" || result.code === "attempt_expired") return "forget";
  return wasUncertain ? "keep" : "forget";
}
