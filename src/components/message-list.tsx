"use client";

import { useEffect, useRef } from "react";
import type { ChatMessage } from "@/lib/chat/chat-store";
import { MessageItem } from "./message-item";

// If the reader is within this distance of the bottom, new tokens keep the view pinned.
const NEAR_BOTTOM_PX = 80;

type MessageListProps = {
  messages: ChatMessage[];
  retryableId?: string | null;
  onRetry?: (messageId: string) => void;
  // False for a chat that nobody saves. The empty state then says so.
  saved?: boolean;
};

export function MessageList({ messages, retryableId, onRetry, saved = true }: MessageListProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const previousCount = useRef(0);

  function handleScroll() {
    const element = containerRef.current;
    if (!element) return;
    const distance = element.scrollHeight - element.scrollTop - element.clientHeight;
    stickToBottom.current = distance < NEAR_BOTTOM_PX;
  }

  // Runs after every change of messages (each token creates a new array).
  // A new message always scrolls down; a new token only does if the reader is at the bottom.
  useEffect(() => {
    const element = containerRef.current;
    if (messages.length !== previousCount.current) {
      previousCount.current = messages.length;
      stickToBottom.current = true;
    }
    if (element && stickToBottom.current) element.scrollTop = element.scrollHeight;
  }, [messages]);

  if (messages.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center text-center">
        <p className="text-lg text-ink">Ask the agent anything</p>
        <p className="mt-1 max-w-prose text-sm text-muted">
          The answer streams in token by token. Press Stop to cancel it.
        </p>
        {!saved && (
          <p className="mt-3 max-w-prose text-xs text-muted">
            This chat is not saved. Use New chat to keep a conversation.
          </p>
        )}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      role="log"
      aria-label="Conversation"
      className="min-h-0 flex-1 space-y-6 overflow-y-auto pr-2"
    >
      {messages.map((message) => (
        <MessageItem
          key={message.id}
          message={message}
          onRetry={onRetry && message.id === retryableId ? () => onRetry(message.id) : undefined}
        />
      ))}
    </div>
  );
}
