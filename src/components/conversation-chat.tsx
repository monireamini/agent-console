"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { createChatStore, selectIsStreaming, type SavedChat } from "@/lib/chat/chat-store";
import { fetchConversation } from "@/lib/conversations/conversation-client";
import { conversationKeys } from "@/lib/conversations/query-keys";
import { ChatScreen } from "./chat-screen";
import { ChatStoreContext } from "./chat-store-context";

// One store for this conversation, filled once from the saved data.
function SavedChatScreen({ saved, footer }: { saved: SavedChat; footer?: ReactNode }) {
  const [store] = useState(() => createChatStore(undefined, saved));
  const queryClient = useQueryClient();

  useEffect(() => {
    // When an answer ends, the server has new data: mark ours as old.
    const unsubscribe = store.subscribe((state, previous) => {
      if (selectIsStreaming(previous) && !selectIsStreaming(state)) {
        void queryClient.invalidateQueries({ queryKey: conversationKeys.all });
      }
    });
    return () => {
      unsubscribe();
      // Leaving the page cancels a running answer.
      store.getState().stop();
    };
  }, [store, queryClient]);

  return (
    <ChatStoreContext.Provider value={store}>
      <ChatScreen footer={footer} />
    </ChatStoreContext.Provider>
  );
}

export function ConversationChat({ id, footer }: { id: string; footer?: ReactNode }) {
  const { data } = useQuery({
    queryKey: conversationKeys.detail(id),
    queryFn: ({ signal }) => fetchConversation(id, signal),
    // Forget it on leaving, so the next visit starts from fresh server data.
    gcTime: 0,
  });

  if (!data) return <p role="status">Loading conversation…</p>;
  // The key gives another conversation another store.
  return <SavedChatScreen key={data.id} saved={data} footer={footer} />;
}
