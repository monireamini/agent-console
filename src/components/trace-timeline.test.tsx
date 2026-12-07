import { render, screen } from "@testing-library/react";
import type { ToolCall, TraceStep } from "@/lib/chat/chat-store";
import { TraceTimeline } from "./trace-timeline";

function step(overrides: Partial<TraceStep> = {}): TraceStep {
  return {
    stepId: "s1",
    agent: "worker",
    label: "Using the calculator",
    status: "running",
    toolCalls: [],
    ...overrides,
  };
}

function call(overrides: Partial<ToolCall> = {}): ToolCall {
  return { callId: "c1", name: "calculator", args: {}, status: "running", ...overrides };
}

describe("TraceTimeline", () => {
  it("explains what will appear when there are no steps", () => {
    render(<TraceTimeline steps={[]} />);

    expect(screen.getByText("Agent steps and tool calls will appear here.")).toBeInTheDocument();
  });

  it("shows the step label, the agent and the status", () => {
    render(<TraceTimeline steps={[step()]} />);

    expect(screen.getByText("Using the calculator")).toBeInTheDocument();
    expect(screen.getByText("worker · Running…")).toBeInTheDocument();
  });

  it("lists the tool calls of a step with their statuses", () => {
    render(
      <TraceTimeline
        steps={[
          step({
            status: "done",
            toolCalls: [
              call({ status: "success" }),
              call({ callId: "c2", name: "clock", status: "failed" }),
            ],
          }),
        ]}
      />,
    );

    expect(screen.getByText("calculator")).toBeInTheDocument();
    expect(screen.getByText("Done")).toBeInTheDocument();
    expect(screen.getByText("clock")).toBeInTheDocument();
    expect(screen.getByText("Failed")).toBeInTheDocument();
  });

  it("shows a stopped step", () => {
    render(<TraceTimeline steps={[step({ status: "stopped" })]} />);

    expect(screen.getByText("worker · Stopped")).toBeInTheDocument();
  });
});
