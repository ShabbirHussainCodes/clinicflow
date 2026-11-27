import { describe, expect, it } from "vitest";

import {
  ATTEMPT_STORAGE_KEY,
  ATTEMPT_TTL_MS,
  attemptAfterResult,
  clearAttempt,
  createAttempt,
  isAttemptExpired,
  randomAttemptId,
  readAttempt,
  saveAttempt,
} from "@/lib/booking-attempt";
import { attemptIdSchema } from "@/lib/validation/booking";

function memoryStore() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

describe("booking attempt IDs", () => {
  it("are random version-4 UUIDs accepted by the server schema", () => {
    const ids = new Set(Array.from({ length: 200 }, () => randomAttemptId()));
    expect(ids.size).toBe(200);
    for (const id of ids) expect(attemptIdSchema.safeParse(id).success).toBe(true);
  });

  it("stores only the ID and creation time, never patient details", () => {
    const store = memoryStore();
    const attempt = createAttempt(1_000);
    saveAttempt(attempt, store);
    expect(JSON.parse(store.data.get(ATTEMPT_STORAGE_KEY) ?? "")).toEqual({
      id: attempt.id,
      createdAt: 1_000,
    });
    expect(readAttempt(store)).toEqual(attempt);
    clearAttempt(store);
    expect(readAttempt(store)).toBeNull();
  });

  it("discards corrupted storage instead of sending it", () => {
    const store = memoryStore();
    store.setItem(ATTEMPT_STORAGE_KEY, JSON.stringify({ id: "x", createdAt: 1 }));
    expect(readAttempt(store)).toBeNull();
    expect(store.data.has(ATTEMPT_STORAGE_KEY)).toBe(false);
    store.setItem(ATTEMPT_STORAGE_KEY, "{not json");
    expect(readAttempt(store)).toBeNull();
  });

  it("tolerates blocked storage", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readAttempt(blocked)).toBeNull();
    expect(() => saveAttempt(createAttempt(), blocked)).not.toThrow();
    expect(() => clearAttempt(blocked)).not.toThrow();
    expect(readAttempt(null)).toBeNull();
  });

  it("expires before the database forgets the attempt", () => {
    const attempt = createAttempt(0);
    expect(ATTEMPT_TTL_MS).toBeLessThan(24 * 60 * 60 * 1000);
    expect(isAttemptExpired(attempt, ATTEMPT_TTL_MS - 1)).toBe(false);
    expect(isAttemptExpired(attempt, ATTEMPT_TTL_MS)).toBe(true);
    // A clock set far in the past makes the stored time unusable.
    expect(isAttemptExpired({ ...attempt, createdAt: 10 * 60_000 }, 0)).toBe(true);
  });
});

describe("keeping or forgetting the attempt after an answer", () => {
  it("forgets it after success or an answer that settles the attempt", () => {
    expect(attemptAfterResult({ ok: true }, true)).toBe("forget");
    expect(attemptAfterResult({ ok: false, code: "attempt_conflict" }, true)).toBe("forget");
    expect(attemptAfterResult({ ok: false, code: "attempt_expired" }, true)).toBe("forget");
  });

  it("keeps it while the outcome is uncertain", () => {
    expect(attemptAfterResult({ ok: false, code: "uncertain" }, false)).toBe("keep");
  });

  it("keeps it after a refusal that follows an uncertain send, so a retry cannot book twice", () => {
    // e.g. the rate limit stops a retry while an earlier send may still have been saved.
    for (const code of ["rate_limited", "rejected", "validation", "slot_unavailable"]) {
      expect(attemptAfterResult({ ok: false, code }, true)).toBe("keep");
    }
  });

  it("starts a new attempt after a plain refusal", () => {
    expect(attemptAfterResult({ ok: false, code: "slot_unavailable" }, false)).toBe("forget");
    expect(attemptAfterResult({ ok: false, code: "rate_limited" }, false)).toBe("forget");
  });
});
