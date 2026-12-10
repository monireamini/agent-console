import { isKnownEventType, type AgentEvent, type AgentName } from "./events";

export class StreamProtocolError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StreamProtocolError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAgentName(value: unknown): value is AgentName {
  return value === "worker" || value === "reviewer";
}

export function parseAgentEvent(value: unknown): AgentEvent | null {
  if (!isRecord(value)) return null;

  switch (value.type) {
    case "start":
      return typeof value.runId === "string" ? { type: "start", runId: value.runId } : null;
    case "token":
      if (typeof value.text !== "string") return null;
      if (value.stepId === undefined) return { type: "token", text: value.text };
      return typeof value.stepId === "string"
        ? { type: "token", text: value.text, stepId: value.stepId }
        : null;
    case "done":
      return value.reason === "complete" || value.reason === "aborted"
        ? { type: "done", reason: value.reason }
        : null;
    case "error": {
      const { code, message, retryable } = value;
      if (typeof code !== "string" || typeof message !== "string") return null;
      if (retryable === undefined) return { type: "error", code, message };
      return typeof retryable === "boolean" ? { type: "error", code, message, retryable } : null;
    }
    case "step_start":
      return typeof value.stepId === "string" &&
        isAgentName(value.agent) &&
        typeof value.label === "string"
        ? { type: "step_start", stepId: value.stepId, agent: value.agent, label: value.label }
        : null;
    case "step_end":
      return typeof value.stepId === "string" ? { type: "step_end", stepId: value.stepId } : null;
    case "tool_call":
      return typeof value.callId === "string" &&
        typeof value.stepId === "string" &&
        typeof value.name === "string" &&
        isRecord(value.args)
        ? {
            type: "tool_call",
            callId: value.callId,
            stepId: value.stepId,
            name: value.name,
            args: value.args,
          }
        : null;
    case "tool_result":
      return typeof value.callId === "string" &&
        typeof value.ok === "boolean" &&
        typeof value.output === "string"
        ? { type: "tool_result", callId: value.callId, ok: value.ok, output: value.output }
        : null;
    default:
      return null;
  }
}

function parseLine(line: string): AgentEvent | null {
  let json: unknown;
  try {
    json = JSON.parse(line);
  } catch {
    throw new StreamProtocolError("Malformed event line: not valid JSON.");
  }

  const event = parseAgentEvent(json);
  if (event) return event;

  if (isRecord(json) && typeof json.type === "string" && !isKnownEventType(json.type)) {
    return null;
  }
  throw new StreamProtocolError("Malformed event line: unknown event shape.");
}

export async function* readEvents(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<AgentEvent, void, void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (line.trim() === "") continue;
        const event = parseLine(line);
        if (event) yield event;
      }
    }

    buffer += decoder.decode();
    if (buffer.trim() !== "") {
      const event = parseLine(buffer);
      if (event) yield event;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}
