import { render, screen, within } from "@testing-library/react";
import type { AssistantMessage, ToolCall, TraceStep } from "@/lib/chat/chat-store";
import { MessageItem } from "./message-item";

function assistant(overrides: Partial<AssistantMessage> = {}): AssistantMessage {
  return { id: "a1", role: "assistant", text: "", status: "done", ...overrides };
}

function step(stepId: string, toolCalls: ToolCall[]): TraceStep {
  return { stepId, agent: "worker", label: "Using a tool", status: "done", toolCalls };
}

const calculatorCall: ToolCall = {
  callId: "c1",
  name: "calculator",
  args: { expression: "2+2" },
  status: "success",
  output: "4",
};

const clockCall: ToolCall = { callId: "c2", name: "clock", args: {}, status: "success" };

describe("MessageItem with tool calls", () => {
  it("shows the tool-call card inside the answer, before the text", () => {
    render(
      <MessageItem
        message={assistant({ text: "The answer is 4.", steps: [step("s1", [calculatorCall])] })}
      />,
    );

    const article = screen.getByRole("article", { name: "Agent" });
    expect(
      within(article).getByRole("group", { name: "Tool call: calculator" }),
    ).toBeInTheDocument();
    expect(article).toHaveTextContent("The answer is 4.");
    expect(article.firstElementChild).toHaveAttribute("role", "group");
  });

  it("shows one card for every tool call of every step", () => {
    render(
      <MessageItem
        message={assistant({ steps: [step("s1", [calculatorCall]), step("s2", [clockCall])] })}
      />,
    );

    expect(screen.getAllByRole("group")).toHaveLength(2);
  });

  it("shows no cards for an answer without steps", () => {
    render(<MessageItem message={assistant({ text: "Hello" })} />);

    expect(screen.queryByRole("group")).not.toBeInTheDocument();
  });
});

describe("MessageItem trace button", () => {
  const answer = { id: "a1", role: "assistant", text: "Hi", status: "done" } as const;

  it("is there when the answer has a trace", () => {
    const onShowTrace = jest.fn();
    render(<MessageItem message={{ ...answer, requestId: "req-1" }} onShowTrace={onShowTrace} />);

    screen.getByRole("button", { name: "View trace" }).click();

    expect(onShowTrace).toHaveBeenCalled();
  });

  it("is missing when there is nothing to show", () => {
    render(<MessageItem message={answer} onShowTrace={() => undefined} />);

    expect(screen.queryByRole("button", { name: "View trace" })).not.toBeInTheDocument();
  });
});
