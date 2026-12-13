import { createMockProvider } from "./mock-provider";
import type { AgentProvider } from "./provider";

// A typo must not silently give the mock agent, so an unknown name throws.
export function selectProvider(value: string | undefined): AgentProvider {
  const name = value?.trim() || "mock";
  if (name === "mock") return createMockProvider();
  throw new Error(`Unknown AGENT_PROVIDER "${name}". Use "mock".`);
}
