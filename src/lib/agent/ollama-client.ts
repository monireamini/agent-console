// Streams one answer from Ollama's /api/chat: one JSON object per line.
import { readLines } from "./read-lines";

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export type OllamaConfig = { baseUrl: string; model: string; fetch?: typeof fetch };

export class OllamaError extends Error {
  readonly code: string;
  readonly retryable: boolean;

  constructor(code: string, message: string, retryable: boolean) {
    super(message);
    this.name = "OllamaError";
    this.code = code;
    this.retryable = retryable;
  }
}

function failed(message: string): OllamaError {
  return new OllamaError("ollama_failed", message, true);
}

function parseChunk(line: string): { content: string; done: boolean } {
  let json: unknown;
  try {
    json = JSON.parse(line);
  } catch {
    throw failed("Ollama sent a line that is not JSON.");
  }
  if (typeof json !== "object" || json === null) throw failed("Ollama sent an unknown line.");
  // After the response has started, an error arrives as a line, not as a status.
  if ("error" in json) throw failed(`Ollama failed: ${String(json.error)}`);

  const message = "message" in json ? json.message : null;
  const content =
    typeof message === "object" && message !== null && "content" in message ? message.content : "";
  return {
    content: typeof content === "string" ? content : "",
    done: "done" in json && json.done === true,
  };
}

export async function* streamCompletion(
  config: OllamaConfig,
  messages: ChatMessage[],
  signal?: AbortSignal,
): AsyncGenerator<string, void, void> {
  const { baseUrl, model, fetch: send = fetch } = config;

  let response: Response;
  try {
    response = await send(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // Temperature 0: the same prompt gives (almost) the same reply, which a tool line needs.
      body: JSON.stringify({ model, messages, stream: true, options: { temperature: 0 } }),
      // Also cancels the wait while the model is loading.
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new OllamaError("ollama_unreachable", "Ollama is not running.", true);
  }

  if (response.status === 404) {
    const message = `Model "${model}" is not installed. Run: ollama pull ${model}`;
    throw new OllamaError("model_not_found", message, false);
  }
  if (!response.ok || !response.body) throw failed(`Ollama answered ${response.status}.`);

  try {
    for await (const line of readLines(response.body)) {
      const { content, done } = parseChunk(line);
      if (content) yield content;
      if (done) return;
    }
  } catch (error) {
    if (error instanceof OllamaError || signal?.aborted) throw error;
    throw failed("The connection to Ollama was lost.");
  }
  // Without `done: true`, the answer may be cut.
  throw failed("Ollama ended the answer too early.");
}
