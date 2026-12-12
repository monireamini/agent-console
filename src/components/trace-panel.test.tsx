import { render, screen } from "@testing-library/react";
import type { TraceRun } from "@/lib/chat/trace-runs";
import { TracePanel } from "./trace-panel";

const runs: TraceRun[] = [
  { id: "a1", prompt: "first", steps: [] },
  { id: "a2", prompt: "second", steps: [], requestId: "r2" },
];

const group = (prompt: string) => screen.getByText(prompt).closest("details");

describe("TracePanel", () => {
  it("explains what will appear when there are no runs", () => {
    render(<TracePanel runs={[]} />);

    expect(screen.getByText("Agent steps and tool calls will appear here.")).toBeInTheDocument();
  });

  it("opens only the newest run", () => {
    render(<TracePanel runs={runs} />);

    expect(group("first")).not.toHaveAttribute("open");
    expect(group("second")).toHaveAttribute("open");
    expect(screen.getByText("Request id: r2")).toBeInTheDocument();
  });

  it("closes the older run when a new one arrives", () => {
    const { rerender } = render(<TracePanel runs={runs.slice(0, 1)} />);
    expect(group("first")).toHaveAttribute("open");

    rerender(<TracePanel runs={runs} />);

    expect(group("first")).not.toHaveAttribute("open");
  });
});
