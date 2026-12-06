import type { AgentEvent } from "./events";

export class StreamProtocolError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StreamProtocolError";
  }
}

export function parseAgentEvent(value: unknown): AgentEvent | null {
  if (typeof value !== "object" || value === null || !("type" in value)) return null;

  switch (value.type) {
    case "start":
      return "runId" in value && typeof value.runId === "string"
        ? { type: "start", runId: value.runId }
        : null;
    case "token":
      return "text" in value && typeof value.text === "string"
        ? { type: "token", text: value.text }
        : null;
    case "done":
      return "reason" in value && (value.reason === "complete" || value.reason === "aborted")
        ? { type: "done", reason: value.reason }
        : null;
    case "error":
      return "code" in value &&
        typeof value.code === "string" &&
        "message" in value &&
        typeof value.message === "string"
        ? { type: "error", code: value.code, message: value.message }
        : null;
    default:
      return null;
  }
}

function parseLine(line: string): AgentEvent {
  let json: unknown;
  try {
    json = JSON.parse(line);
  } catch {
    throw new StreamProtocolError("Malformed event line: not valid JSON.");
  }

  const event = parseAgentEvent(json);
  if (!event) throw new StreamProtocolError("Malformed event line: unknown event shape.");
  return event;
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
        if (line.trim() !== "") yield parseLine(line);
      }
    }

    buffer += decoder.decode();
    if (buffer.trim() !== "") yield parseLine(buffer);
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}
