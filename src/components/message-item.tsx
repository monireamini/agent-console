import type { AssistantMessage, ChatMessage } from "@/lib/chat/chat-store";
import { ToolCallCard } from "./tool-call-card";

// Presentational: it only turns one message into markup. No state, no store.
export function MessageItem({ message }: { message: ChatMessage }) {
  if (message.role === "user") {
    return (
      <article
        aria-label="You"
        className="ml-auto w-fit max-w-[85%] rounded-bubble bg-bubble px-4 py-2 whitespace-pre-wrap text-ink"
      >
        {message.text}
      </article>
    );
  }

  return <AssistantItem message={message} />;
}

// The agent answer has no border or bubble: just text, tool-call cards when the agent used
// tools, and a small status line when needed.
function AssistantItem({ message }: { message: AssistantMessage }) {
  const hasText = message.text !== "";
  const toolCalls = message.steps?.flatMap((step) => step.toolCalls) ?? [];

  return (
    <article aria-label="Agent" className="space-y-2 text-ink">
      {toolCalls.map((call) => (
        <ToolCallCard key={call.callId} call={call} />
      ))}
      {hasText && <p className="whitespace-pre-wrap">{message.text}</p>}
      {message.status === "streaming" && !hasText && <p className="text-muted">Thinking…</p>}
      {message.status === "stopped" && <p className="text-sm text-muted">Stopped</p>}
      {message.status === "error" && (
        <p role="alert" className="text-sm text-red-400">
          {message.errorMessage ?? "Something went wrong."}
        </p>
      )}
    </article>
  );
}
