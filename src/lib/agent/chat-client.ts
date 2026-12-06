import type { AgentEvent } from "./events";
import { readEvents } from "./ndjson-reader";

async function errorMessage(response: Response): Promise<string> {
  const data: unknown = await response.json().catch(() => null);
  if (typeof data === "object" && data !== null && "error" in data) {
    if (typeof data.error === "string") return data.error;
  }
  return `Request failed with status ${response.status}.`;
}

export async function* streamChat(
  prompt: string,
  signal?: AbortSignal,
): AsyncGenerator<AgentEvent, void, void> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt }),
    signal,
  });

  if (!response.ok) throw new Error(await errorMessage(response));
  if (!response.body) throw new Error("The response has no body to read.");

  yield* readEvents(response.body);
}
