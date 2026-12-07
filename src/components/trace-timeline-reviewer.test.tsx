import { render, screen } from "@testing-library/react";
import type { TraceStep } from "@/lib/chat/chat-store";
import { TraceTimeline } from "./trace-timeline";

function reviewer(overrides: Partial<TraceStep> = {}): TraceStep {
  return {
    stepId: "s2",
    agent: "reviewer",
    label: "Checking the answer",
    status: "done",
    toolCalls: [],
    ...overrides,
  };
}

describe("TraceTimeline with a reviewer", () => {
  it("shows the reviewer's note under its step", () => {
    render(<TraceTimeline steps={[reviewer({ text: "Checked the calculation." })]} />);

    expect(screen.getByText("Checking the answer")).toBeInTheDocument();
    expect(screen.getByText("reviewer · Done")).toBeInTheDocument();
    expect(screen.getByText("Checked the calculation.")).toBeInTheDocument();
  });

  it("shows the note so far while the reviewer is still running", () => {
    render(<TraceTimeline steps={[reviewer({ status: "running", text: "Checked the" })]} />);

    expect(screen.getByText("reviewer · Running…")).toBeInTheDocument();
    expect(screen.getByText("Checked the")).toBeInTheDocument();
  });
});
