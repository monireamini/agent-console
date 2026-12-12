import type { TraceRun } from "@/lib/chat/trace-runs";
import { TraceTimeline } from "./trace-timeline";

// Presentational: one collapsible group per prompt. The native <details> element keeps the
// open state, so no React state is needed. The newest group starts open.
export function TracePanel({ runs }: { runs: TraceRun[] }) {
  if (runs.length === 0) return <TraceTimeline steps={[]} />;

  return (
    <div>
      {runs.map((run, index) => (
        <details
          key={run.id}
          open={index === runs.length - 1}
          className="border-t border-line py-1"
        >
          <summary className="cursor-pointer truncate py-1 text-ink">{run.prompt}</summary>
          <div className="pt-2">
            {run.steps.length > 0 ? <TraceTimeline steps={run.steps} /> : <p>No agent steps.</p>}
            {run.requestId && (
              <p className="my-2 font-mono text-xs break-all">Request id: {run.requestId}</p>
            )}
          </div>
        </details>
      ))}
    </div>
  );
}
