import type { AgentEvent } from "./events";
import { OllamaError, streamCompletion, type OllamaConfig } from "./ollama-client";
import type { AgentInput, AgentProvider } from "./provider";

async function* runOllama(
  config: OllamaConfig,
  input: AgentInput,
  signal?: AbortSignal,
): AsyncGenerator<AgentEvent, void, void> {
  yield { type: "start", runId: crypto.randomUUID() };

  try {
    const messages = [{ role: "user" as const, content: input.prompt }];
    for await (const text of streamCompletion(config, messages, signal)) {
      if (signal?.aborted) break;
      yield { type: "token", text };
    }
  } catch (error) {
    // A stop by the user is not a failure.
    if (!signal?.aborted) {
      if (!(error instanceof OllamaError)) throw error;
      const { code, message, retryable } = error;
      yield { type: "error", code, message, retryable };
      return;
    }
  }

  yield { type: "done", reason: signal?.aborted ? "aborted" : "complete" };
}

export function createOllamaProvider(config: OllamaConfig): AgentProvider {
  return { run: (input, { signal }) => runOllama(config, input, signal) };
}
