import { runMockAgent } from "./mock-agent";
import type { AgentProvider } from "./provider";

export function createMockProvider(): AgentProvider {
  // Used by the mock agent's `-once` commands.
  const failed = new Set<string>();

  return {
    info: { name: "mock" },
    run: (input, { signal, retriever, idempotencyKey }) =>
      runMockAgent(input, {
        signal,
        retriever,
        reviewer: true,
        failures: { key: idempotencyKey, failed },
      }),
  };
}
