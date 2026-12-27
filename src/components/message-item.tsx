import type { AssistantMessage, ChatMessage } from "@/lib/chat/chat-store";
import { CitedAnswer } from "./cited-answer";
import { ProviderLabel } from "./provider-label";
import { ThinkingDots } from "./thinking-dots";
import { ToolCallCard } from "./tool-call-card";

// Presentational: it only turns one message into markup. No state, no store.
export function MessageItem({
  message,
  onRetry,
  onShowTrace,
}: {
  message: ChatMessage;
  onRetry?: () => void;
  onShowTrace?: () => void;
}) {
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

  return <AssistantItem message={message} onRetry={onRetry} onShowTrace={onShowTrace} />;
}

// The agent answer has no border or bubble: just text, tool-call cards when the agent used
// tools, and a small status line when needed.
function AssistantItem({
  message,
  onRetry,
  onShowTrace,
}: {
  message: AssistantMessage;
  onRetry?: () => void;
  onShowTrace?: () => void;
}) {
  const hasTrace = Boolean(message.steps?.length || message.requestId);
  const attempts = message.attempts ?? 1;
  const hasText = message.text !== "";
  const reviewed = message.steps?.some((step) => step.agent === "reviewer") ?? false;
  const toolCalls = message.steps?.flatMap((step) => step.toolCalls) ?? [];
  const sources = toolCalls.flatMap((call) => call.sources ?? []);

  return (
    <article aria-label="Agent" className="space-y-2 text-ink">
      {toolCalls.map((call) => (
        <ToolCallCard key={call.callId} call={call} />
      ))}
      {hasText && <CitedAnswer text={message.text} sources={sources} />}
      {message.status === "streaming" && !hasText && (
        <p className="flex h-6 items-center gap-2 pl-px text-muted">
          <ThinkingDots />
          {attempts > 1 ? <span>Retrying…</span> : <span className="sr-only">Thinking…</span>}
        </p>
      )}
      {message.status === "done" && message.provider && (
        <ProviderLabel provider={message.provider} reviewed={reviewed} />
      )}
      {message.status === "done" && attempts > 1 && (
        <p className="text-sm text-muted">Answered on attempt {attempts}</p>
      )}
      {message.status === "stopped" && <p className="text-sm text-muted">Stopped</p>}
      {message.status === "error" && (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-red-400">
            {message.errorMessage ?? "Something went wrong."}
          </p>
          {message.requestId && (
            <p className="font-mono text-xs text-muted">Request id: {message.requestId}</p>
          )}
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="rounded-chip border border-line bg-chip px-3 py-1 text-sm text-ink hover:border-line-focus"
            >
              Retry
            </button>
          )}
        </div>
      )}
      {onShowTrace && hasTrace && (
        // Only where the trace column is hidden.
        <button
          type="button"
          onClick={onShowTrace}
          className="block rounded-chip border border-line px-3 py-1 text-xs text-muted hover:text-ink lg:hidden"
        >
          View trace
        </button>
      )}
    </article>
  );
}
