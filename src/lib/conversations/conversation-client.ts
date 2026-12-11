// Browser calls to the conversation API. Only a type comes from the server module.
import type { Conversation, ConversationSummary } from "./conversation-repository";

export async function fetchConversations(signal?: AbortSignal): Promise<ConversationSummary[]> {
  const response = await fetch("/api/conversations", { signal });
  // fetch does not reject on an HTTP error, and TanStack Query needs a rejection.
  if (!response.ok) throw new Error(`Request failed with status ${response.status}.`);
  const data = (await response.json()) as { conversations: ConversationSummary[] };
  return data.conversations;
}

export async function fetchConversation(id: string, signal?: AbortSignal): Promise<Conversation> {
  const response = await fetch(`/api/conversations/${encodeURIComponent(id)}`, { signal });
  if (!response.ok) throw new Error(`Request failed with status ${response.status}.`);
  const data = (await response.json()) as { conversation: Conversation };
  return data.conversation;
}
