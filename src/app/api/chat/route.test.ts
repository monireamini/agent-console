/**
 * @jest-environment node
 */
import type { AgentEvent } from "@/lib/agent/events";
import { buildMockReply } from "@/lib/agent/mock-agent";
import { POST } from "./route";

function chatRequest(body: unknown, signal?: AbortSignal): Request {
  return new Request("http://localhost/api/chat", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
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

describe("POST /api/chat", () => {
  it("streams NDJSON events from start to done", async () => {
    const response = await POST(chatRequest({ prompt: "hello" }));
    const events = await readEvents(response);
    const text = events.flatMap((event) => (event.type === "token" ? [event.text] : [])).join("");

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/x-ndjson; charset=utf-8");
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect(events[0]?.type).toBe("start");
    expect(events.at(-1)).toEqual({ type: "done", reason: "complete" });
    expect(text).toBe(buildMockReply("hello"));
  });

  it("returns 400 when the body is not valid JSON", async () => {
    const response = await POST(chatRequest("not json"));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Body must be valid JSON." });
  });

  it("returns 400 when the prompt is invalid", async () => {
    const response = await POST(chatRequest({ prompt: "" }));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "prompt must not be empty." });
  });

  it("stops the stream when the request is already aborted", async () => {
    const response = await POST(chatRequest({ prompt: "hello" }, AbortSignal.abort()));
    const events = await readEvents(response);

    expect(events.map((event) => event.type)).toEqual(["start", "done"]);
    expect(events.at(-1)).toEqual({ type: "done", reason: "aborted" });
  });
});
