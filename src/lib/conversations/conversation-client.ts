// Browser calls to the conversation API. Only a type comes from the server module.
import type { Conversation, ConversationSummary } from "./conversation-repository";

// fetch does not reject on an HTTP error, and TanStack Query needs a rejection.
function assertOk(response: Response) {
  if (!response.ok) throw new Error(`Request failed with status ${response.status}.`);
}

export async function fetchConversations(signal?: AbortSignal): Promise<ConversationSummary[]> {
  const response = await fetch("/api/conversations", { signal });
  assertOk(response);
  const data = (await response.json()) as { conversations: ConversationSummary[] };
  return data.conversations;
}

export async function fetchConversation(id: string, signal?: AbortSignal): Promise<Conversation> {
  const response = await fetch(`/api/conversations/${encodeURIComponent(id)}`, { signal });
  assertOk(response);
  const data = (await response.json()) as { conversation: Conversation };
  return data.conversation;
}

export async function createConversation(): Promise<Conversation> {
  const response = await fetch("/api/conversations", { method: "POST" });
  assertOk(response);
  const data = (await response.json()) as { conversation: Conversation };
  return data.conversation;
}

export async function deleteConversation(id: string): Promise<void> {
  const response = await fetch(`/api/conversations/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  // 404 means it is already gone, which is what we wanted.
  if (response.status !== 404) assertOk(response);
}
