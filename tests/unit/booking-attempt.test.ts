import { describe, expect, it } from "vitest";

import {
  ATTEMPT_STORAGE_KEY,
  ATTEMPT_TTL_MS,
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
