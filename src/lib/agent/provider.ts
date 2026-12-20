// What the chat route needs from an agent. The mock agent and, later, Ollama implement it.
import type { Retriever } from "../rag/retriever";
import type { AgentEvent, ProviderInfo } from "./events";

export type AgentInput = { prompt: string };

export type RunOptions = {
  signal?: AbortSignal;
  retriever?: Retriever;
  // The Idempotency-Key of the request, or null if it has none.
  idempotencyKey: string | null;
};

export type AgentProvider = {
  info: ProviderInfo;
  run(input: AgentInput, options: RunOptions): AsyncGenerator<AgentEvent, void, void>;
};

// Puts the provider into the `start` event, so every provider is labelled in the same way and
// none of them has to know about the label.
export async function* withProviderInfo(
  events: AsyncIterable<AgentEvent>,
  info: ProviderInfo,
): AsyncGenerator<AgentEvent, void, void> {
  for await (const event of events) {
    yield event.type === "start" ? { ...event, provider: info } : event;
  }
}
