import type { ProviderInfo } from "@/lib/agent/events";
import { assertNever } from "@/lib/assert-never";

// "gemma3:4b · Ollama · reviewed". "reviewed" is only said when a reviewer step really ran.
export function providerLabel(provider: ProviderInfo, reviewed: boolean): string {
  let base: string;
  switch (provider.name) {
    case "mock":
      base = "Mock agent";
      break;
    case "ollama":
      base = `${provider.model ?? "Model"} · Ollama`;
      break;
    default:
      return assertNever(provider.name);
  }
  return reviewed ? `${base} · reviewed` : base;
}
