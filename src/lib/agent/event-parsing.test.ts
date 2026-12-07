/**
 * @jest-environment node
 */
import { isKnownEventType, isTerminalEvent, type AgentEvent } from "./events";
import { encodeEvent } from "./ndjson";
import { parseAgentEvent, readEvents, StreamProtocolError } from "./ndjson-reader";

const encoder = new TextEncoder();

function streamOfText(text: string): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(text));
      controller.close();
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

const stepStart: AgentEvent = {
  type: "step_start",
  stepId: "s1",
  agent: "worker",
  label: "Answering",
};
const toolCall: AgentEvent = {
  type: "tool_call",
  callId: "c1",
  stepId: "s1",
  name: "calculator",
  args: { expression: "2+2" },
};
const toolResult: AgentEvent = { type: "tool_result", callId: "c1", ok: true, output: "4" };
const stepEnd: AgentEvent = { type: "step_end", stepId: "s1" };

const traceRun: AgentEvent[] = [
  { type: "start", runId: "r1" },
  stepStart,
  toolCall,
  toolResult,
  stepEnd,
  { type: "token", text: "Four" },
  { type: "done", reason: "complete" },
];

describe("parseAgentEvent: trace events", () => {
  it("accepts a step_start", () => {
    expect(parseAgentEvent(stepStart)).toEqual(stepStart);
  });

  it("accepts a step_end", () => {
    expect(parseAgentEvent(stepEnd)).toEqual(stepEnd);
  });

  it("accepts a tool_call with object args", () => {
    expect(parseAgentEvent(toolCall)).toEqual(toolCall);
  });

  it("accepts a tool_result, also a failed one", () => {
    const failed = { type: "tool_result", callId: "c1", ok: false, output: "Division by zero" };

    expect(parseAgentEvent(toolResult)).toEqual(toolResult);
    expect(parseAgentEvent(failed)).toEqual(failed);
  });

  it("rejects a step_start with an unknown agent", () => {
    expect(parseAgentEvent({ ...stepStart, agent: "planner" })).toBeNull();
  });

  it("rejects a tool_call when args is not a plain object", () => {
    for (const args of [null, [], "2+2", 4]) {
      expect(parseAgentEvent({ ...toolCall, args })).toBeNull();
    }
  });

  it("rejects a tool_result when ok is not a boolean", () => {
    expect(parseAgentEvent({ ...toolResult, ok: "yes" })).toBeNull();
  });
});

describe("event types", () => {
  it("knows every event type and nothing else", () => {
    for (const event of traceRun) {
      expect(isKnownEventType(event.type)).toBe(true);
    }
    expect(isKnownEventType("future_thing")).toBe(false);
    expect(isKnownEventType("toString")).toBe(false);
  });

  it("does not treat trace events as terminal", () => {
    expect(traceRun.filter(isTerminalEvent)).toEqual([{ type: "done", reason: "complete" }]);
  });
});

describe("readEvents: trace events and unknown types", () => {
  it("reads a whole run with steps and tool calls, in order", async () => {
    const text = traceRun.map((event) => encodeEvent(event)).join("");

    expect(await collect(readEvents(streamOfText(text)))).toEqual(traceRun);
  });

  it("skips an event type it does not know and keeps the rest", async () => {
    const text = [
      JSON.stringify({ type: "start", runId: "r1" }),
      JSON.stringify({ type: "future_thing", value: 1 }),
      JSON.stringify({ type: "done", reason: "complete" }),
    ].join("\n");

    expect(await collect(readEvents(streamOfText(`${text}\n`)))).toEqual([
      { type: "start", runId: "r1" },
      { type: "done", reason: "complete" },
    ]);
  });

  it("throws when a known type has the wrong shape", async () => {
    const text = `${JSON.stringify({ type: "tool_call", callId: "c1" })}\n`;

    await expect(collect(readEvents(streamOfText(text)))).rejects.toThrow(StreamProtocolError);
  });

  it("throws when a line has no type at all", async () => {
    await expect(collect(readEvents(streamOfText('{"hello":1}\n')))).rejects.toThrow(
      StreamProtocolError,
    );
  });
});
