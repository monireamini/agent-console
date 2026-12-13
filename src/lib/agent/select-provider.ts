import { createMockProvider } from "./mock-provider";
import { createOllamaProvider } from "./ollama-provider";
import type { AgentProvider } from "./provider";

// A typo must not silently give the mock agent, so an unknown name throws.
export function selectProvider(
  value: string | undefined,
  env: Record<string, string | undefined> = process.env,
): AgentProvider {
  const name = value?.trim() || "mock";
  if (name === "mock") return createMockProvider();
  if (name === "ollama") {
    return createOllamaProvider({
      baseUrl: env.OLLAMA_URL?.trim() || "http://127.0.0.1:11434",
      model: env.OLLAMA_MODEL?.trim() || "gemma3:4b",
    });
  }
  throw new Error(`Unknown AGENT_PROVIDER "${name}". Use "mock" or "ollama".`);
}
