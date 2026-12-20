/**
 * @jest-environment node
 */
import type { AgentEvent } from "./events";
import { createOllamaProvider } from "./ollama-provider";
import { withProviderInfo } from "./provider";

async function* events(): AsyncGenerator<AgentEvent, void, void> {
  yield { type: "start", runId: "r" };
  yield { type: "token", text: "Hi" };
  yield { type: "done", reason: "complete" };
}

async function collect(source: AsyncIterable<AgentEvent>): Promise<AgentEvent[]> {
  const all: AgentEvent[] = [];
  for await (const event of source) all.push(event);
  return all;
}

describe("withProviderInfo", () => {
  it("adds the provider to the start event and changes nothing else", async () => {
    const result = await collect(withProviderInfo(events(), { name: "ollama", model: "tiny" }));

    expect(result).toEqual([
      { type: "start", runId: "r", provider: { name: "ollama", model: "tiny" } },
      { type: "token", text: "Hi" },
      { type: "done", reason: "complete" },
    ]);
  });

  it("stops the source when the reader stops", async () => {
    let closed = false;
    async function* source(): AsyncGenerator<AgentEvent, void, void> {
      try {
        yield { type: "start", runId: "r" };
        yield { type: "token", text: "never read" };
      } finally {
        closed = true;
      }
    }

    for await (const event of withProviderInfo(source(), { name: "mock" })) {
      if (event.type === "start") break;
    }

    expect(closed).toBe(true);
  });
});

describe("the provider info", () => {
  it("tells the Ollama provider's model", () => {
    const provider = createOllamaProvider({ baseUrl: "http://ollama", model: "tiny" });

    expect(provider.info).toEqual({ name: "ollama", model: "tiny" });
  });
});
