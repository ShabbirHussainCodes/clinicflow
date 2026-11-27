import { signPayload } from "@/lib/events/sign";

/**
 * Outbox dispatcher.
 *
 * Pure orchestration with injected dependencies so it can be unit-tested without a database or an
 * HTTP server. The route handler wires in the Supabase-backed store and a fetch-based sender.
 *
 * Delivery guarantee: AT LEAST ONCE. A crash after a successful POST but before the event is
 * marked delivered causes a retry, so consumers must de-duplicate on the event `id`
 * (documented in docs/N8N_INTEGRATION.md).
 */

export interface ClaimedEvent {
  id: string;
  event_type: string;
  payload: unknown;
  attempts: number;
  /** Proof of ownership issued by the claim; bookkeeping is ignored without the current token. */
  claim_token: string;
}

export interface EventStore {
  enqueueReminders(leadHours: number): Promise<number>;
  claim(limit: number, lockSeconds: number): Promise<ClaimedEvent[]>;
  /** False when the event must not be sent (stale reminder, or ownership lost). */
  prepare(event: ClaimedEvent): Promise<boolean>;
  /** Each returns false when another dispatcher owns the event by now. */
  complete(event: ClaimedEvent): Promise<boolean>;
  fail(event: ClaimedEvent, error: string, maxAttempts: number): Promise<boolean>;
  /** Puts a claimed but unstarted event straight back in the queue. */
  release(event: ClaimedEvent): Promise<boolean>;
  /** Deletes delivered events older than the retention period; returns how many were removed. */
  purgeDelivered(olderThanDays: number): Promise<number>;
}

export type SendResult = { ok: true } | { ok: false; error: string };
export type Sender = (event: ClaimedEvent) => Promise<SendResult>;

export interface DispatchSummary {
  remindersQueued: number;
  claimed: number;
  delivered: number;
  failed: number;
  purged: number;
  skipped: number;
  /** Claimed events returned to the queue because the time budget ran out. */
  released: number;
  /** Events whose bookkeeping was refused because another run had reclaimed them. */
  ownershipLost: number;
  /** True when the run stopped early; the remaining work is retried by the next run. */
  incomplete: boolean;
}

/**
 * Time limits for one dispatcher run. The defaults fit a 60-second hosting request limit: no new
 * HTTP request starts unless it can time out and be recorded before the budget ends, and the
 * claim lease is far longer than the budget, so a live run never loses its batch to another run.
 * If the process dies, its events become claimable again when the lease expires.
 */
export const DISPATCH_LIMITS = {
  budgetMs: 45_000,
  sendTimeoutMs: 8_000,
  /** Time kept back for recording a result (and the final purge). */
  reserveMs: 3_000,
  lockSeconds: 120,
  batchSize: 10,
} as const;

export async function dispatchBatch(options: {
  store: EventStore;
  send: Sender;
  reminderLeadHours: number;
  retentionDays?: number;
  batchSize?: number;
  maxAttempts?: number;
  budgetMs?: number;
  /** Must equal the sender's own timeout. */
  sendTimeoutMs?: number;
  reserveMs?: number;
  lockSeconds?: number;
  now?: () => number;
}): Promise<DispatchSummary> {
  const {
    store,
    send,
    reminderLeadHours,
    retentionDays = 30,
    batchSize = DISPATCH_LIMITS.batchSize,
    maxAttempts = 8,
    budgetMs = DISPATCH_LIMITS.budgetMs,
    sendTimeoutMs = DISPATCH_LIMITS.sendTimeoutMs,
    reserveMs = DISPATCH_LIMITS.reserveMs,
    lockSeconds = DISPATCH_LIMITS.lockSeconds,
    now = Date.now,
  } = options;

  if (budgetMs + sendTimeoutMs + reserveMs >= lockSeconds * 1000) {
    throw new Error("Dispatch budget must be well inside the claim lease.");
  }

  const deadline = now() + budgetMs;
  const summary: DispatchSummary = {
    remindersQueued: 0,
    claimed: 0,
    delivered: 0,
    failed: 0,
    purged: 0,
    skipped: 0,
    released: 0,
    ownershipLost: 0,
    incomplete: false,
  };

  summary.remindersQueued = await store.enqueueReminders(reminderLeadHours);

  if (now() + sendTimeoutMs + reserveMs > deadline) {
    summary.incomplete = true;
    return summary;
  }

  const events = await store.claim(batchSize, lockSeconds);
  summary.claimed = events.length;

  for (const [index, event] of events.entries()) {
    // Never start a request that could outlive the budget: hand the rest back instead.
    if (now() + sendTimeoutMs + reserveMs > deadline) {
      for (const pending of events.slice(index)) {
        if (await store.release(pending)) summary.released += 1;
        else summary.ownershipLost += 1;
      }
      summary.incomplete = true;
      break;
    }

    if (!(await store.prepare(event))) {
      summary.skipped += 1;
      continue;
    }
    let result: SendResult;
    try {
      result = await send(event);
    } catch {
      result = { ok: false, error: "unexpected sender error" };
    }

    const recorded = result.ok
      ? await store.complete(event)
      : await store.fail(event, result.error, maxAttempts);
    if (result.ok) summary.delivered += 1;
    else summary.failed += 1;
    if (!recorded) summary.ownershipLost += 1;
  }

  // Delivered events contain patient contact details, so they are not kept forever. Purging is
  // housekeeping: skip it when the budget is spent, the next run will do it.
  if (now() + reserveMs <= deadline) {
    summary.purged = await store.purgeDelivered(retentionDays);
  }

  return summary;
}

export function createWebhookSender(config: {
  url: string;
  secret: string;
  /** Optional static token sent as X-ClinicFlow-Token (for receivers that only support header auth). */
  authToken?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  now?: () => number;
}): Sender {
  const {
    url,
    secret,
    authToken,
    timeoutMs = DISPATCH_LIMITS.sendTimeoutMs,
    fetchImpl = fetch,
    now = Date.now,
  } = config;

  return async (event) => {
    const body = JSON.stringify(event.payload);
    const timestamp = String(Math.floor(now() / 1000));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetchImpl(url, {
        method: "POST",
        redirect: "error",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "ClinicFlow-Webhook/1",
          "X-ClinicFlow-Event-Id": event.id,
          "X-ClinicFlow-Event-Type": event.event_type,
          "X-ClinicFlow-Timestamp": timestamp,
          "X-ClinicFlow-Delivery-Attempt": String(event.attempts),
          "X-ClinicFlow-Signature": signPayload(secret, timestamp, body),
          ...(authToken ? { "X-ClinicFlow-Token": authToken } : {}),
        },
        body,
      });
      // Only the status code is recorded: response bodies could echo personal data.
      return response.ok ? { ok: true } : { ok: false, error: `HTTP ${response.status}` };
    } catch (error) {
      const timedOut = error instanceof Error && error.name === "AbortError";
      return { ok: false, error: timedOut ? "timeout" : "network error" };
    } finally {
      clearTimeout(timer);
    }
  };
}
