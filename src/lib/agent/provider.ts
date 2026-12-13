// What the chat route needs from an agent. The mock agent and, later, Ollama implement it.
import type { Retriever } from "../rag/retriever";
import type { AgentEvent } from "./events";

export type AgentInput = { prompt: string };

export type RunOptions = {
  signal?: AbortSignal;
  retriever?: Retriever;
  // The Idempotency-Key of the request, or null if it has none.
  idempotencyKey: string | null;
};

export type AgentProvider = {
  run(input: AgentInput, options: RunOptions): AsyncGenerator<AgentEvent, void, void>;
};
