"use client";

import { useContext, type ReactNode } from "react";
import { useStore } from "zustand";
import { selectIsStreaming, selectRetryableId } from "@/lib/chat/chat-store";
import { toTraceRuns } from "@/lib/chat/trace-runs";
import { ChatStoreContext } from "./chat-store-context";
import { Composer } from "./composer";
import { MessageList } from "./message-list";
import { TracePanel } from "./trace-panel";

// The only component that talks to the store. Each selector reads one small slice,
// so this component re-renders only when that slice changes.
export function ChatScreen({ footer }: { footer?: ReactNode }) {
  const store = useContext(ChatStoreContext);
  const messages = useStore(store, (state) => state.messages);
  const isStreaming = useStore(store, selectIsStreaming);
  const send = useStore(store, (state) => state.send);
  const stop = useStore(store, (state) => state.stop);
  const retry = useStore(store, (state) => state.retry);
  const retryableId = useStore(store, selectRetryableId);
  const conversationId = useStore(store, (state) => state.conversationId);

  return (
    <div className="flex h-full min-h-0 gap-6">
      <section
        aria-label="Chat"
        className="mx-auto flex w-full max-w-3xl min-w-0 flex-1 flex-col gap-3"
      >
        <MessageList
          messages={messages}
          saved={conversationId !== null}
          retryableId={retryableId}
          onRetry={(messageId) => void retry(messageId)}
        />
        <Composer isStreaming={isStreaming} onSend={(prompt) => void send(prompt)} onStop={stop} />
        {footer}
      </section>
      <aside
        aria-label="Trace"
        className="hidden w-72 shrink-0 overflow-y-auto border-l border-line py-1 pl-4 text-sm text-muted lg:block"
      >
        <h2 className="mb-3 font-medium text-ink">Trace</h2>
        <TracePanel runs={toTraceRuns(messages)} />
      </aside>
    </div>
  );
}
