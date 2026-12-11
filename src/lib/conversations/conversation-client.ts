// Browser calls to the conversation API. Only a type comes from the server module.
import type { ConversationSummary } from "./conversation-repository";

export async function fetchConversations(signal?: AbortSignal): Promise<ConversationSummary[]> {
  const response = await fetch("/api/conversations", { signal });
  // fetch does not reject on an HTTP error, and TanStack Query needs a rejection.
  if (!response.ok) throw new Error(`Request failed with status ${response.status}.`);
  const data = (await response.json()) as { conversations: ConversationSummary[] };
  return data.conversations;
}
