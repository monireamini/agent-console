// Gets vectors from Ollama's /api/embed.
import type { Embed } from "./embedding-retriever";

export const EMBED_MODEL = "nomic-embed-text";
const TIMEOUT_MS = 30_000;

export type EmbedderConfig = { baseUrl: string; model?: string; fetch?: typeof fetch };

function isVector(value: unknown): value is number[] {
  return Array.isArray(value) && value.length > 0 && value.every((n) => typeof n === "number");
}

export function createOllamaEmbedder(config: EmbedderConfig): Embed {
  const { baseUrl, model = EMBED_MODEL, fetch: send = fetch } = config;

  return async (texts, kind) => {
    // nomic-embed-text is trained with these prefixes.
    const prefix = kind === "query" ? "search_query: " : "search_document: ";
    const response = await send(`${baseUrl}/api/embed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, input: texts.map((text) => prefix + text) }),
      // A search must not hang for ever.
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Ollama embeddings answered ${response.status}.`);

    const body: unknown = await response.json();
    const vectors =
      typeof body === "object" && body !== null && "embeddings" in body ? body.embeddings : null;
    if (!Array.isArray(vectors) || vectors.length !== texts.length || !vectors.every(isVector)) {
      throw new Error("Ollama sent embeddings in an unknown shape.");
    }
    return vectors;
  };
}
