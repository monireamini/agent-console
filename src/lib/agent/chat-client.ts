import { ChatRequestError } from "./chat-error";
import type { AgentEvent } from "./events";
import { readEvents, StreamProtocolError } from "./ndjson-reader";

export type StreamChatOptions = {
  idempotencyKey?: string;
  // The server saves the exchange in this conversation.
  conversationId?: string;
  onRequestId?: (requestId: string) => void;
};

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
  options: StreamChatOptions = {},
): AsyncGenerator<AgentEvent, void, void> {
  const { idempotencyKey, conversationId, onRequestId } = options;
  let response: Response;
  try {
    response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(idempotencyKey && { "Idempotency-Key": idempotencyKey }),
      },
      body: JSON.stringify({ prompt, conversationId }),
      signal,
    });
  } catch (caught) {
    if (signal?.aborted) throw caught;
    throw new ChatRequestError("Could not reach the server.", true);
  }

  const requestId = response.headers.get("X-Request-Id");
  if (requestId) onRequestId?.(requestId);

  if (!response.ok) {
    const retryable = response.status >= 500 || response.status === 409;
    throw new ChatRequestError(await errorMessage(response), retryable);
  }
  if (!response.body) throw new Error("The response has no body to read.");

  try {
    yield* readEvents(response.body);
  } catch (caught) {
    // A broken protocol is a bug: the same request would break again.
    if (signal?.aborted || caught instanceof StreamProtocolError) throw caught;
    throw new ChatRequestError("The connection was lost.", true);
  }
}
