"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchConversations } from "@/lib/conversations/conversation-client";
import { conversationKeys } from "@/lib/conversations/query-keys";
import { ConversationList } from "./conversation-list";

export function ConversationSidebar() {
  const { data, isError, refetch } = useQuery({
    queryKey: conversationKeys.all,
    queryFn: ({ signal }) => fetchConversations(signal),
  });

  return (
    <nav
      aria-label="Conversations"
      className="hidden min-h-0 flex-1 overflow-y-auto text-sm md:block"
    >
      <h2 className="mb-1 px-2 text-xs text-muted">Conversations</h2>
      <ConversationList conversations={data} isError={isError} onRetry={() => void refetch()} />
    </nav>
  );
}
