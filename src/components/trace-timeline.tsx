import type { StepStatus, ToolCallStatus, TraceStep } from "@/lib/chat/chat-store";
import type { Source } from "@/lib/agent/events";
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

// A search score has no fixed maximum, so it is shown compared with the best result.
function SourceMatches({ sources }: { sources: Source[] }) {
  const best = Math.max(...sources.map((source) => source.score));

  return (
    <div className="mt-2">
      <ul className="space-y-2">
        {sources.map((source) => {
          const percent = best > 0 ? Math.round((source.score / best) * 100) : 0;
          return (
            <li key={source.id}>
              <p className="text-ink">
                {source.title}
                <span className="text-muted">
                  {" "}
                  · {percent === 100 ? "best match" : `${percent}%`}
                </span>
              </p>
              <div aria-hidden="true" className="mt-1 h-0.5 rounded-full bg-line">
                <div className="h-full rounded-full bg-muted" style={{ width: `${percent}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-2">Strength compared with the best result</p>
    </div>
  );
}

// Presentational: the steps of one run on a vertical line, with their tool calls. No state.
export function TraceTimeline({ steps }: { steps: TraceStep[] }) {
  if (steps.length === 0) {
    return <p>Agent steps and tool calls will appear here.</p>;
  }

  return (
    <ol aria-label="Agent steps" className="ml-1">
      {steps.map((step) => (
        <li
          key={step.stepId}
          className="relative space-y-1 border-l border-line pb-4 pl-4 last:border-transparent last:pb-1"
        >
          <span
            aria-hidden="true"
            className={`absolute top-1.5 -left-[4.5px] size-2 rounded-full ${dotClass(step.status)}`}
          />
          <p className="text-ink">{step.label}</p>
          <p className="text-xs">
            {step.agent} · {STEP_STATUS_LABEL[step.status]}
          </p>
          {step.text && <p className="text-xs whitespace-pre-wrap text-ink">{step.text}</p>}
          {step.toolCalls.length > 0 && (
            <ul className="space-y-1">
              {step.toolCalls.map((call) => (
                <li key={call.callId} className="rounded-chip bg-chip px-2.5 py-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-ink">{call.name}</span>
                    <span className={call.status === "failed" ? "text-red-400" : undefined}>
                      {TOOL_CALL_STATUS_LABEL[call.status]}
                    </span>
                  </div>
                  {call.sources && <SourceMatches sources={call.sources} />}
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}
