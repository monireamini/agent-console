/**
 * @jest-environment node
 */
import type { AgentEvent } from "./events";
import { encodeEvent } from "./ndjson";
import { parseAgentEvent, readEvents, StreamProtocolError } from "./ndjson-reader";

const encoder = new TextEncoder();

function streamOf(chunks: Uint8Array[]): ReadableStream<Uint8Array> {
  let index = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      const chunk = chunks[index];
      index += 1;
      if (chunk) controller.enqueue(chunk);
      else controller.close();
    },
  });
}

async function collect(events: AsyncIterable<AgentEvent>): Promise<AgentEvent[]> {
  const all: AgentEvent[] = [];
  for await (const event of events) {
    all.push(event);
  }
  return all;
}

const sample: AgentEvent[] = [
  { type: "start", runId: "r1" },
  { type: "token", text: "سلام " },
  { type: "done", reason: "complete" },
];
const sampleText = sample.map((event) => encodeEvent(event)).join("");

describe("readEvents", () => {
  it("reads several events from one chunk", async () => {
    const events = await collect(readEvents(streamOf([encoder.encode(sampleText)])));

    expect(events).toEqual(sample);
  });

  it("rebuilds events even when every byte arrives in its own chunk", async () => {
    const bytes = encoder.encode(sampleText);
    const chunks = Array.from(bytes, (byte) => Uint8Array.of(byte));

    const events = await collect(readEvents(streamOf(chunks)));

    expect(events).toEqual(sample);
  });

  it("reads a last event that has no trailing newline", async () => {
    const text = sampleText.slice(0, -1);

    const events = await collect(readEvents(streamOf([encoder.encode(text)])));

    expect(events).toEqual(sample);
  });

  it("skips blank lines", async () => {
    const text = `\n${encodeEvent(sample[0] as AgentEvent)}\n\n`;

    const events = await collect(readEvents(streamOf([encoder.encode(text)])));

    expect(events).toEqual([sample[0]]);
  });

  it("throws a protocol error for invalid JSON and for a known event with a wrong shape", async () => {
    await expect(collect(readEvents(streamOf([encoder.encode("not json\n")])))).rejects.toThrow(
      StreamProtocolError,
    );
    await expect(
      collect(readEvents(streamOf([encoder.encode('{"type":"token"}\n')]))),
    ).rejects.toThrow(StreamProtocolError);
  });

  it("cancels the underlying stream when the consumer stops early", async () => {
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(sampleText));
      },
      cancel() {
        cancelled = true;
      },
    });

    for await (const event of readEvents(body)) {
      expect(event.type).toBe("start");
      break;
    }

    expect(cancelled).toBe(true);
  });
});

describe("parseAgentEvent", () => {
  it("accepts the four event types", () => {
    for (const event of [...sample, { type: "error", code: "x", message: "boom" } as const]) {
      expect(parseAgentEvent(event)).toEqual(event);
    }
  });

  it("rejects wrong shapes", () => {
    for (const value of [null, "x", {}, { type: "token" }, { type: "done", reason: "later" }]) {
      expect(parseAgentEvent(value)).toBeNull();
    }
  });
});

describe("parseAgentEvent with sources", () => {
  const result = { type: "tool_result", callId: "c1", ok: true, output: "1 source" };
  const source = { id: "a#b", title: "A", snippet: "text", score: 1.5 };

  it("keeps the sources and drops unknown fields", () => {
    const event = parseAgentEvent({ ...result, sources: [{ ...source, extra: true }] });

    expect(event).toStrictEqual({ ...result, sources: [source] });
  });

  it("adds no sources key when there are none", () => {
    expect(parseAgentEvent(result)).toStrictEqual(result);
  });

  it("rejects a wrong sources shape", () => {
    for (const sources of ["a", [null], [{ ...source, score: "high" }], [source, {}]]) {
      expect(parseAgentEvent({ ...result, sources })).toBeNull();
    }
  });
});
