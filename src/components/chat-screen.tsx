"use client";

import {
  selectIsStreaming,
  selectLatestRequestId,
  selectLatestSteps,
  selectRetryableId,
  useChatStore,
} from "@/lib/chat/chat-store";
import { Composer } from "./composer";
import { MessageList } from "./message-list";
import { TraceTimeline } from "./trace-timeline";

// The only component that talks to the store. Each selector reads one small slice,
// so this component re-renders only when that slice changes.
export function ChatScreen() {
  const messages = useChatStore((state) => state.messages);
  const isStreaming = useChatStore(selectIsStreaming);
  const steps = useChatStore(selectLatestSteps);
  const send = useChatStore((state) => state.send);
  const stop = useChatStore((state) => state.stop);
  const retry = useChatStore((state) => state.retry);
  const retryableId = useChatStore(selectRetryableId);
  const requestId = useChatStore(selectLatestRequestId);

  return (
    <div className="flex h-full min-h-0 gap-6">
      <section aria-label="Chat" className="flex min-w-0 flex-1 flex-col gap-4">
        <MessageList
          messages={messages}
          retryableId={retryableId}
          onRetry={(messageId) => void retry(messageId)}
        />
        <Composer isStreaming={isStreaming} onSend={(prompt) => void send(prompt)} onStop={stop} />
      </section>
      <aside
        aria-label="Trace"
        className="hidden w-72 shrink-0 overflow-y-auto rounded-bubble border border-line p-4 text-sm text-muted lg:block"
      >
        <TraceTimeline steps={steps} />
        {requestId && <p className="mt-4 font-mono text-xs break-all">Request id: {requestId}</p>}
      </aside>
    </div>
  );
}
