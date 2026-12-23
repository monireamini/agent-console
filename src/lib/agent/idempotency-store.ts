import { isTerminalEvent, type AgentEvent } from "./events";

export const IDEMPOTENCY_TTL_MS = 10 * 60 * 1000;

export type BeginResult =
  | { kind: "run" }
  | { kind: "replay"; events: AgentEvent[] }
  | { kind: "in_progress" }
  | { kind: "key_reused" };

type Entry = {
  prompt: string;
  expiresAt: number;
  // Missing while the run is still going.
  events?: AgentEvent[];
};

export function isValidIdempotencyKey(key: string): boolean {
  return /^[A-Za-z0-9_-]{1,128}$/.test(key);
}

// Only a final result is remembered. Anything temporary may run again.
function isFinal(events: AgentEvent[]): boolean {
  const last = events.at(-1);
  if (!last || !isTerminalEvent(last)) return false;
  return last.type === "done" ? last.reason === "complete" : last.retryable !== true;
}

export function createIdempotencyStore({ ttlMs = IDEMPOTENCY_TTL_MS, now = Date.now } = {}) {
  const entries = new Map<string, Entry>();

  function removeExpired() {
    for (const [key, entry] of entries) {
      if (entry.expiresAt <= now()) entries.delete(key);
    }
  }

  return {
    // Check and reserve in one synchronous step, so no other request can get in between.
    begin(key: string, prompt: string): BeginResult {
      removeExpired();
      const entry = entries.get(key);
      if (!entry) {
        entries.set(key, { prompt, expiresAt: now() + ttlMs });
        return { kind: "run" };
      }
      if (entry.prompt !== prompt) return { kind: "key_reused" };
      return entry.events ? { kind: "replay", events: entry.events } : { kind: "in_progress" };
    },

    finish(key: string, events: AgentEvent[]): void {
      const entry = entries.get(key);
      if (!entry) return;
      if (isFinal(events)) {
        entries.set(key, { prompt: entry.prompt, events, expiresAt: now() + ttlMs });
      } else {
        entries.delete(key);
      }
    },
  };
}

// Passes the events through, and reports all of them when the run ends or is cancelled. It waits for
// onEnd, so the stream closes only after the history is saved.
export async function* recordRun(
  events: AsyncIterable<AgentEvent>,
  onEnd: (seen: AgentEvent[]) => void | Promise<void>,
): AsyncGenerator<AgentEvent, void, void> {
  const seen: AgentEvent[] = [];
  try {
    for await (const event of events) {
      seen.push(event);
      yield event;
    }
  } finally {
    await onEnd(seen);
  }
}

export async function* replayRun(events: AgentEvent[]): AsyncGenerator<AgentEvent, void, void> {
  yield* events;
}
