/**
 * @jest-environment node
 */
import type { AgentEvent } from "./events";
import { createOllamaProvider } from "./ollama-provider";

async function run(send: typeof fetch, signal?: AbortSignal): Promise<AgentEvent[]> {
  const provider = createOllamaProvider({ baseUrl: "http://ollama", model: "tiny", fetch: send });
  const events: AgentEvent[] = [];
  const options = { signal, idempotencyKey: null };
  for await (const event of provider.run({ prompt: "Hi" }, options)) events.push(event);
  return events;
}

describe("createOllamaProvider", () => {
  it("turns the answer into events", async () => {
    const events = await run(
      async () => new Response('{"message":{"content":"Hello"},"done":true}\n'),
    );

    expect(events).toEqual([
      { type: "start", runId: expect.any(String) },
      { type: "token", text: "Hello" },
      { type: "done", reason: "complete" },
    ]);
  });

  it("turns a failure into an error event", async () => {
    const events = await run(async () => new Response("{}", { status: 500 }));

    expect(events.at(-1)).toMatchObject({ type: "error", code: "ollama_failed", retryable: true });
  });

  it("ends as aborted, not as an error, when the user stops", async () => {
    const events = await run(async () => {
      throw new DOMException("Aborted", "AbortError");
    }, AbortSignal.abort());

    expect(events.map((event) => event.type)).toEqual(["start", "done"]);
    expect(events.at(-1)).toEqual({ type: "done", reason: "aborted" });
  });
});
