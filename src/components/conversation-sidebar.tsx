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
      className="hidden w-56 shrink-0 overflow-y-auto text-sm lg:block"
    >
      <h2 className="mb-2 px-2 font-medium">Conversations</h2>
      <ConversationList conversations={data} isError={isError} onRetry={() => void refetch()} />
    </nav>
  );
}
