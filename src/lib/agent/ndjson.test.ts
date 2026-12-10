/**
 * @jest-environment node
 */
import type { AgentEvent } from "./events";
import { encodeEvent, eventsToNdjsonStream } from "./ndjson";

async function* fromList(list: AgentEvent[]): AsyncGenerator<AgentEvent> {
  for (const event of list) {
    yield event;
  }
}

describe("encodeEvent", () => {
  it("writes one JSON object followed by a newline", () => {
    expect(encodeEvent({ type: "token", text: "hi" })).toBe('{"type":"token","text":"hi"}\n');
  });

  it("escapes newlines inside text, so one event stays on one line", () => {
    const line = encodeEvent({ type: "token", text: "a\nb" });

    expect(line.endsWith("\n")).toBe(true);
    expect(line.slice(0, -1)).not.toContain("\n");
  });
});

describe("eventsToNdjsonStream", () => {
  it("turns events into NDJSON lines", async () => {
    const events: AgentEvent[] = [
      { type: "start", runId: "r1" },
      { type: "token", text: "hi" },
      { type: "done", reason: "complete" },
    ];

    const text = await new Response(eventsToNdjsonStream(fromList(events))).text();

    expect(text).toBe(events.map((event) => encodeEvent(event)).join(""));
  });

  it("sends a generic error event when the source throws", async () => {
    async function* broken(): AsyncGenerator<AgentEvent> {
      yield { type: "start", runId: "r1" };
      throw new Error("secret details");
    }

    const text = await new Response(eventsToNdjsonStream(broken())).text();
    const lastLine = text.trim().split("\n").at(-1) ?? "";

    expect(JSON.parse(lastLine)).toEqual({
      type: "error",
      code: "internal",
      message: "Unexpected server error.",
      retryable: true,
    });
    expect(text).not.toContain("secret details");
  });

  it("closes the source when the reader cancels", async () => {
    let closed = false;
    async function* endless(): AsyncGenerator<AgentEvent> {
      try {
        while (true) {
          yield { type: "token", text: "x" };
        }
      } finally {
        closed = true;
      }
    }

    const reader = eventsToNdjsonStream(endless()).getReader();
    await reader.read();
    await reader.cancel();

    expect(closed).toBe(true);
  });
});
