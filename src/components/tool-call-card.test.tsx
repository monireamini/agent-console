import { render, screen } from "@testing-library/react";
import type { ToolCall } from "@/lib/chat/chat-store";
import { ToolCallCard } from "./tool-call-card";

function call(overrides: Partial<ToolCall> = {}): ToolCall {
  return {
    callId: "c1",
    name: "calculator",
    args: { expression: "2+2" },
    status: "running",
    ...overrides,
  };
}

describe("ToolCallCard", () => {
  it("shows the tool name, its arguments and a running status", () => {
    render(<ToolCallCard call={call()} />);

    const card = screen.getByRole("group", { name: "Tool call: calculator" });
    expect(card).toHaveTextContent("calculator");
    expect(card).toHaveTextContent('{"expression":"2+2"}');
    expect(card).toHaveTextContent("Running…");
  });

  it("shows the output when the call succeeded", () => {
    render(<ToolCallCard call={call({ status: "success", output: "4" })} />);

    const card = screen.getByRole("group", { name: "Tool call: calculator" });
    expect(card).toHaveTextContent("Done");
    expect(card).toHaveTextContent("4");
  });

  it("shows the error output when the call failed", () => {
    render(<ToolCallCard call={call({ status: "failed", output: "Division by zero" })} />);

    const card = screen.getByRole("group", { name: "Tool call: calculator" });
    expect(card).toHaveTextContent("Failed");
    expect(card).toHaveTextContent("Division by zero");
  });

  it("says Stopped for a call that never got a result", () => {
    render(<ToolCallCard call={call({ status: "stopped" })} />);

    expect(screen.getByRole("group", { name: "Tool call: calculator" })).toHaveTextContent(
      "Stopped",
    );
  });
});
