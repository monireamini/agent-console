import type { StepStatus, ToolCallStatus, TraceStep } from "@/lib/chat/chat-store";
import { TOOL_CALL_STATUS_LABEL } from "./tool-call-card";

const STEP_STATUS_LABEL: Record<StepStatus, string> = {
  running: "Running…",
  done: "Done",
  stopped: "Stopped",
};

function dotClass(status: StepStatus | ToolCallStatus): string {
  switch (status) {
    case "running":
      return "bg-line-focus animate-pulse";
    case "failed":
      return "bg-red-400";
    default:
      return "bg-muted";
  }
}

// Presentational: the steps of one run, with the tool calls of each step. No state, no store.
export function TraceTimeline({ steps }: { steps: TraceStep[] }) {
  if (steps.length === 0) {
    return <p>Agent steps and tool calls will appear here.</p>;
  }

  return (
    <ol aria-label="Agent steps" className="space-y-4">
      {steps.map((step) => (
        <li key={step.stepId} className="space-y-1">
          <div className="flex items-center gap-2 text-ink">
            <span
              aria-hidden="true"
              className={`size-2 shrink-0 rounded-full ${dotClass(step.status)}`}
            />
            <span>{step.label}</span>
          </div>
          <p className="pl-4 text-xs">
            {step.agent} · {STEP_STATUS_LABEL[step.status]}
          </p>
          {step.text && <p className="pl-4 text-xs whitespace-pre-wrap text-ink">{step.text}</p>}
          {step.toolCalls.length > 0 && (
            <ul className="space-y-1 pl-4">
              {step.toolCalls.map((call) => (
                <li key={call.callId} className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={`size-1.5 shrink-0 rounded-full ${dotClass(call.status)}`}
                    />
                    <span className="font-mono text-ink">{call.name}</span>
                  </span>
                  <span>{TOOL_CALL_STATUS_LABEL[call.status]}</span>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}
