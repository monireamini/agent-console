import type { ToolCall, ToolCallStatus } from "@/lib/chat/chat-store";

export const TOOL_CALL_STATUS_LABEL: Record<ToolCallStatus, string> = {
  running: "Running…",
  success: "Done",
  failed: "Failed",
  stopped: "Stopped",
};

// Presentational: one tool call as a small card. No state, no store.
export function ToolCallCard({ call }: { call: ToolCall }) {
  const failed = call.status === "failed";

  return (
    <div
      role="group"
      aria-label={`Tool call: ${call.name}`}
      className="rounded-chip border border-line px-3 py-2 text-sm"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-ink">{call.name}</span>
        <span className={failed ? "text-red-400" : "text-muted"}>
          {TOOL_CALL_STATUS_LABEL[call.status]}
        </span>
      </div>
      <p className="mt-1 font-mono text-xs break-all text-muted">{JSON.stringify(call.args)}</p>
      {call.output !== undefined && (
        <p className={failed ? "mt-1 text-red-400" : "mt-1 text-ink"}>{call.output}</p>
      )}
    </div>
  );
}
