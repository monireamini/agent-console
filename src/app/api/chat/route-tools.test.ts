/**
 * @jest-environment node
 */
import type { AgentEvent } from "@/lib/agent/events";
import { POST } from "./route";

function chatRequest(body: unknown, signal?: AbortSignal): Request {
  return new Request("http://localhost/api/chat", {
    method: "POST",
    body: JSON.stringify(body),
    signal,
  });
}

async function readEvents(response: Response): Promise<AgentEvent[]> {
  const text = await response.text();
  return text
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as AgentEvent);
}

describe("POST /api/chat with a calculation", () => {
  it("streams the trace events and ends with done", async () => {
    const response = await POST(chatRequest({ prompt: "what is 2+2" }));
    const events = await readEvents(response);

    expect(events.map((event) => event.type).filter((type) => type !== "token")).toEqual([
      "start",
      "step_start",
      "tool_call",
      "tool_result",
      "step_end",
      "step_start",
      "step_end",
      "done",
    ]);
    expect(events.at(-1)).toEqual({ type: "done", reason: "complete" });
  });

  it("stops the stream when the request is already aborted", async () => {
    const response = await POST(chatRequest({ prompt: "what is 2+2" }, AbortSignal.abort()));
    const events = await readEvents(response);

    expect(events.map((event) => event.type)).toEqual(["start", "done"]);
  });
});
