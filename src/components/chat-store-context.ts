"use client";

import { createContext } from "react";
import { useChatStore, type createChatStore } from "@/lib/chat/chat-store";

// Without a provider this is the shared store, which "/" uses.
export const ChatStoreContext = createContext<ReturnType<typeof createChatStore>>(useChatStore);
