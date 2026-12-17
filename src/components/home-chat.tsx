"use client";

import { useQueryClient } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { streamChat } from "@/lib/agent/chat-client";
import { createChatStore, selectIsStreaming } from "@/lib/chat/chat-store";
import { createConversation } from "@/lib/conversations/conversation-client";
import { conversationKeys } from "@/lib/conversations/query-keys";
import { ChatScreen } from "./chat-screen";
import { ChatStoreContext } from "./chat-store-context";
import { ConversationChat } from "./conversation-chat";

const CHAT_PREFIX = "/chats/";

// An empty chat that becomes a saved conversation with its first message.
function NewChatScreen({ footer }: { footer?: ReactNode }) {
  const queryClient = useQueryClient();
  const [store] = useState(() =>
    createChatStore({
      streamChat,
      createId: () => crypto.randomUUID(),
      startConversation: async () => (await createConversation()).id,
    }),
  );

  useEffect(() => {
    const refresh = () => void queryClient.invalidateQueries({ queryKey: conversationKeys.all });
    const unsubscribe = store.subscribe((state, previous) => {
      if (state.conversationId !== null && previous.conversationId === null) {
        // Changes the URL without loading a page, so the answer keeps streaming.
        window.history.replaceState(null, "", `${CHAT_PREFIX}${state.conversationId}`);
        refresh();
      }
      if (selectIsStreaming(previous) && !selectIsStreaming(state)) refresh();
    });
    return () => {
      unsubscribe();
      store.getState().stop();
    };
  }, [store, queryClient]);

  return (
    <ChatStoreContext.Provider value={store}>
      <ChatScreen footer={footer} />
    </ChatStoreContext.Provider>
  );
}

export function HomeChat({ footer }: { footer?: ReactNode }) {
  const pathname = usePathname();
  const [view, setView] = useState({ path: pathname, openedAt: pathname, count: 0 });

  // Coming back to "/" starts an empty chat, even if React kept this page mounted.
  if (view.path !== pathname) {
    const home = pathname === "/";
    setView({
      path: pathname,
      openedAt: home ? pathname : view.openedAt,
      count: home ? view.count + 1 : view.count,
    });
  }

  // The browser's Back button can restore this page on a chat's URL: show the saved chat.
  if (view.openedAt.startsWith(CHAT_PREFIX)) {
    const id = view.openedAt.slice(CHAT_PREFIX.length);
    return <ConversationChat key={id} id={id} footer={footer} />;
  }
  return <NewChatScreen key={view.count} footer={footer} />;
}
