import type { AgentEvent } from "./events";

export function encodeEvent(event: AgentEvent): string {
  return `${JSON.stringify(event)}\n`;
}

export function eventsToNdjsonStream(
  events: AsyncIterable<AgentEvent>,
): ReadableStream<Uint8Array> {
  const iterator = events[Symbol.asyncIterator]();
  const encoder = new TextEncoder();
  let cancelled = false;

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const result = await iterator.next();
        if (cancelled) return;
        if (result.done) {
          controller.close();
          return;
        }
        controller.enqueue(encoder.encode(encodeEvent(result.value)));
      } catch {
        if (cancelled) return;
        const failure: AgentEvent = {
          type: "error",
          code: "internal",
          message: "Unexpected server error.",
          retryable: true,
        };
        controller.enqueue(encoder.encode(encodeEvent(failure)));
        controller.close();
      }
    },
    async cancel() {
      cancelled = true;
      await iterator.return?.();
    },
  });
}
