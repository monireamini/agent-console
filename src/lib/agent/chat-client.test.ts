/**
 * @jest-environment node
 */
import { streamChat } from "./chat-client";
import type { AgentEvent } from "./events";
import { encodeEvent } from "./ndjson";

async function collect(events: AsyncIterable<AgentEvent>): Promise<AgentEvent[]> {
  const all: AgentEvent[] = [];
  for await (const event of events) {
    all.push(event);
  }
  return all;
}

describe("streamChat", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("posts the prompt and yields the streamed events", async () => {
    const events: AgentEvent[] = [
      { type: "start", runId: "r1" },
      { type: "token", text: "hi" },
      { type: "done", reason: "complete" },
    ];
    const fetchSpy = jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(events.map((event) => encodeEvent(event)).join("")));
    const controller = new AbortController();

    const received = await collect(streamChat("hello", controller.signal));

    expect(received).toEqual(events);
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/chat",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ prompt: "hello" }),
        signal: controller.signal,
      }),
    );
  });

  it("throws the server's error message on a 400 response", async () => {
    jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(JSON.stringify({ error: "prompt must not be empty." }), { status: 400 }),
      );

    await expect(collect(streamChat(""))).rejects.toThrow("prompt must not be empty.");
  });

  it("falls back to the status code when the error body is not JSON", async () => {
    jest.spyOn(globalThis, "fetch").mockResolvedValue(new Response("Bad gateway", { status: 502 }));

    await expect(collect(streamChat("hello"))).rejects.toThrow("Request failed with status 502.");
  });
});
