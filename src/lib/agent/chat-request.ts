export const MAX_PROMPT_LENGTH = 4000;

export type ChatRequest = { prompt: string; conversationId?: string };

export type ParseChatRequestResult =
  { ok: true; value: ChatRequest } | { ok: false; error: string };

export function parseChatRequest(body: unknown): ParseChatRequestResult {
  if (typeof body !== "object" || body === null) {
    return { ok: false, error: "Body must be a JSON object." };
  }

  const prompt = "prompt" in body ? body.prompt : undefined;
  if (typeof prompt !== "string") {
    return { ok: false, error: "prompt must be a string." };
  }

  const trimmed = prompt.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: "prompt must not be empty." };
  }
  if (trimmed.length > MAX_PROMPT_LENGTH) {
    return { ok: false, error: `prompt must be at most ${MAX_PROMPT_LENGTH} characters.` };
  }

  const conversationId = "conversationId" in body ? body.conversationId : undefined;
  if (
    conversationId !== undefined &&
    (typeof conversationId !== "string" || conversationId === "")
  ) {
    return { ok: false, error: "conversationId must be a non-empty string." };
  }

  return { ok: true, value: { prompt: trimmed, ...(conversationId && { conversationId }) } };
}
