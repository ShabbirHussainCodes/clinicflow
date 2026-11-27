import { describe, expect, it, vi } from "vitest";

import {
  createWebhookSender,
  dispatchBatch,
  type ClaimedEvent,
  type EventStore,
} from "@/lib/events/dispatcher";
import { verifySignature } from "@/lib/events/sign";

function event(id: string, attempts = 1): ClaimedEvent {
  return {
    id,
    event_type: "appointment.created",
    payload: { id, type: "appointment.created" },
    attempts,
    claim_token: `token-${id}`,
  };
}

function fakeStore(events: ClaimedEvent[]) {
  const calls = {
    completed: [] as string[],
    failed: [] as { id: string; error: string; max: number }[],
    leads: [] as number[],
    purges: [] as number[],
    released: [] as string[],
    claims: [] as { limit: number; lockSeconds: number }[],
  };
  const store: EventStore = {
    enqueueReminders: async (lead) => {
      calls.leads.push(lead);
      return 2;
    },
    claim: async (limit, lockSeconds) => {
      calls.claims.push({ limit, lockSeconds });
      return events;
    },
    prepare: async () => true,
    complete: async (e) => {
      calls.completed.push(e.id);
      return true;
    },
    release: async (e) => {
      calls.released.push(e.id);
      return true;
    },
    purgeDelivered: async (days) => {
      calls.purges.push(days);
      return 3;
    },
    fail: async (e, error, max) => {
      calls.failed.push({ id: e.id, error, max });
      return true;
    },
  };
  return { store, calls };
}

describe("dispatchBatch", () => {
  it("queues reminders, delivers events and marks them complete", async () => {
    const { store, calls } = fakeStore([event("a"), event("b")]);
    const summary = await dispatchBatch({
      store,
      send: async () => ({ ok: true }),
      reminderLeadHours: 24,
    });
    expect(summary).toEqual({
      remindersQueued: 2,
      claimed: 2,
      delivered: 2,
      failed: 0,
      purged: 3,
      skipped: 0,
      released: 0,
      ownershipLost: 0,
      incomplete: false,
    });
    expect(calls.purges).toEqual([30]);
    expect(calls.completed).toEqual(["a", "b"]);
    expect(calls.leads).toEqual([24]);
  });

  it("records failures without stopping the batch (one bad event does not block the rest)", async () => {
    const { store, calls } = fakeStore([event("a"), event("b"), event("c")]);
    const send = vi.fn(async (e: ClaimedEvent) =>
      e.id === "b" ? { ok: false as const, error: "HTTP 500" } : { ok: true as const },
    );
    const summary = await dispatchBatch({ store, send, reminderLeadHours: 24, maxAttempts: 5 });
    expect(summary).toMatchObject({ claimed: 3, delivered: 2, failed: 1 });
    expect(calls.failed).toEqual([{ id: "b", error: "HTTP 500", max: 5 }]);
    expect(calls.completed).toEqual(["a", "c"]);
  });

  it("treats a throwing sender as a failed delivery", async () => {
    const { store, calls } = fakeStore([event("a")]);
    const summary = await dispatchBatch({
      store,
      send: async () => {
        throw new Error("boom with patient details");
      },
      reminderLeadHours: 24,
    });
    expect(summary.failed).toBe(1);
    // The thrown message is replaced by a generic one so nothing sensitive is stored.
    expect(calls.failed[0]?.error).toBe("unexpected sender error");
  });

  it("does not send a reminder invalidated after the batch was claimed", async () => {
    const reminder = { ...event("stale"), event_type: "appointment.reminder_due" };
    const { store, calls } = fakeStore([reminder, event("live")]);
    store.prepare = async (e) => e.id !== "stale";
    const send = vi.fn(async () => ({ ok: true as const }));
    const summary = await dispatchBatch({ store, send, reminderLeadHours: 24 });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ id: "live" }));
    expect(calls.completed).toEqual(["live"]);
    expect(summary).toMatchObject({ skipped: 1, delivered: 1, failed: 0 });
  });

  it("does nothing when the queue is empty", async () => {
    const { store, calls } = fakeStore([]);
    const summary = await dispatchBatch({
      store,
      send: async () => ({ ok: true }),
      reminderLeadHours: 24,
    });
    expect(summary.claimed).toBe(0);
    expect(calls.completed).toEqual([]);
  });
});

describe("createWebhookSender", () => {
  const secret = "a-long-shared-secret-value";

  it("adds the optional static token header only when configured", async () => {
    const seen: Record<string, string>[] = [];
    const fetchImpl = (async (_url: string, init: RequestInit) => {
      seen.push(init.headers as Record<string, string>);
      return new Response("ok");
    }) as unknown as typeof fetch;
    await createWebhookSender({ url: "https://x.example", secret, fetchImpl })(event("a"));
    await createWebhookSender({
      url: "https://x.example",
      secret,
      authToken: "token-1234567890abcdef",
      fetchImpl,
    })(event("b"));
    expect(seen[0]).not.toHaveProperty("X-ClinicFlow-Token");
    expect(seen[1]?.["X-ClinicFlow-Token"]).toBe("token-1234567890abcdef");
  });

  it("posts the payload with verifiable signature headers", async () => {
    let captured: { url: string; init: RequestInit } | undefined;
    const fetchImpl = (async (url: string, init: RequestInit) => {
      captured = { url, init };
      return new Response("ok", { status: 200 });
    }) as unknown as typeof fetch;

    const send = createWebhookSender({
      url: "https://n8n.example/webhook/abc",
      secret,
      fetchImpl,
      now: () => 1_700_000_000_000,
    });
    const result = await send(event("evt-1", 3));
    expect(result).toEqual({ ok: true });

    const headers = captured?.init.headers as Record<string, string>;
    expect(headers["X-ClinicFlow-Event-Id"]).toBe("evt-1");
    expect(headers["X-ClinicFlow-Event-Type"]).toBe("appointment.created");
    expect(headers["X-ClinicFlow-Delivery-Attempt"]).toBe("3");
    expect(captured?.init.redirect).toBe("error");
    expect(
      verifySignature(
        secret,
        headers["X-ClinicFlow-Timestamp"] ?? "",
        String(captured?.init.body),
        headers["X-ClinicFlow-Signature"] ?? "",
        {
          now: 1_700_000_000_000,
        },
      ),
    ).toBe(true);
  });

  it("reports only the HTTP status for non-2xx responses", async () => {
    const fetchImpl = (async () =>
      new Response("secret body with PII", { status: 502 })) as unknown as typeof fetch;
    const send = createWebhookSender({ url: "https://x.example", secret, fetchImpl });
    expect(await send(event("a"))).toEqual({ ok: false, error: "HTTP 502" });
  });

  it("reports timeouts and network errors generically", async () => {
    const aborting = (async () => {
      const error = new Error("aborted");
      error.name = "AbortError";
      throw error;
    }) as unknown as typeof fetch;
    expect(
      await createWebhookSender({ url: "https://x.example", secret, fetchImpl: aborting })(
        event("a"),
      ),
    ).toEqual({
      ok: false,
      error: "timeout",
    });

    const failing = (async () => {
      throw new TypeError("fetch failed: ECONNREFUSED 10.0.0.5");
    }) as unknown as typeof fetch;
    expect(
      await createWebhookSender({ url: "https://x.example", secret, fetchImpl: failing })(
        event("a"),
      ),
    ).toEqual({
      ok: false,
      error: "network error",
    });
  });
});

describe("dispatchBatch time budget", () => {
  function clock(start = 1_000_000) {
    let current = start;
    return {
      now: () => current,
      advance: (ms: number) => {
        current += ms;
      },
    };
  }

  it("claims a bounded batch with a lease far longer than the run", async () => {
    const { store, calls } = fakeStore([event("a")]);
    await dispatchBatch({ store, send: async () => ({ ok: true }), reminderLeadHours: 24 });
    expect(calls.claims).toEqual([{ limit: 10, lockSeconds: 120 }]);
  });

  it("stops starting requests before the budget ends and releases the rest for the next run", async () => {
    const events = Array.from({ length: 10 }, (_, index) => event(`e${index}`));
    const { store, calls } = fakeStore(events);
    const time = clock();
    // Every request hangs until the sender's own 8-second timeout.
    const send = vi.fn(async () => {
      time.advance(8_000);
      return { ok: false as const, error: "timeout" };
    });
    const summary = await dispatchBatch({
      store,
      send,
      reminderLeadHours: 24,
      now: time.now,
    });
    // Requests start at 0, 8, 16, 24 and 32 s; one starting at 40 s could end after 45 s.
    expect(send).toHaveBeenCalledTimes(5);
    expect(summary).toMatchObject({
      claimed: 10,
      failed: 5,
      released: 5,
      incomplete: true,
      ownershipLost: 0,
    });
    expect(calls.released).toEqual(["e5", "e6", "e7", "e8", "e9"]);
    expect(calls.failed.map((item) => item.id)).toEqual(["e0", "e1", "e2", "e3", "e4"]);
    // Worst case: 40 s of requests plus bookkeeping stays inside the 60 s route limit.
    expect(time.now() - 1_000_000).toBeLessThanOrEqual(45_000);
  });

  it("does not claim anything when enqueueing already used the budget", async () => {
    const { store, calls } = fakeStore([event("a")]);
    const time = clock();
    store.enqueueReminders = async () => {
      time.advance(40_000);
      return 0;
    };
    const summary = await dispatchBatch({
      store,
      send: async () => ({ ok: true }),
      reminderLeadHours: 24,
      now: time.now,
    });
    expect(calls.claims).toEqual([]);
    expect(summary).toMatchObject({ claimed: 0, incomplete: true });
  });

  it("reports when another run took over an event before its result was recorded", async () => {
    const { store } = fakeStore([event("a"), event("b")]);
    store.complete = async (e) => e.id !== "a";
    const summary = await dispatchBatch({
      store,
      send: async () => ({ ok: true }),
      reminderLeadHours: 24,
    });
    expect(summary).toMatchObject({ delivered: 2, ownershipLost: 1, incomplete: false });
  });

  it("refuses a configuration whose budget could outlive the claim lease", async () => {
    const { store } = fakeStore([]);
    await expect(
      dispatchBatch({
        store,
        send: async () => ({ ok: true }),
        reminderLeadHours: 24,
        budgetMs: 110_000,
        lockSeconds: 120,
      }),
    ).rejects.toThrow(/inside the claim lease/);
  });
});
