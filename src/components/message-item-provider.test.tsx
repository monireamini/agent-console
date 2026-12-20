import { render, screen } from "@testing-library/react";
import type { AssistantMessage } from "@/lib/chat/chat-store";
import { MessageItem } from "./message-item";

function assistant(overrides: Partial<AssistantMessage> = {}): AssistantMessage {
  return {
    id: "a1",
    role: "assistant",
    text: "Done.",
    status: "done",
    provider: { name: "ollama", model: "tiny" },
    ...overrides,
  };
}

describe("MessageItem with a provider", () => {
  it("shows who answered under a finished answer", () => {
    render(<MessageItem message={assistant()} />);

    expect(screen.getByText("tiny · Ollama")).toBeInTheDocument();
  });

  it("says reviewed when a reviewer step ran", () => {
    const steps = [
      {
        stepId: "s1",
        agent: "reviewer" as const,
        label: "Checking",
        status: "done" as const,
        toolCalls: [],
      },
    ];

    render(<MessageItem message={assistant({ steps })} />);

    expect(screen.getByText("tiny · Ollama · reviewed")).toBeInTheDocument();
  });

  it("shows no label while the answer is still coming, or without a provider", () => {
    const { rerender } = render(<MessageItem message={assistant({ status: "streaming" })} />);
    expect(screen.queryByText("tiny · Ollama")).not.toBeInTheDocument();

    rerender(<MessageItem message={assistant({ provider: undefined })} />);
    expect(screen.queryByText(/Ollama/)).not.toBeInTheDocument();
  });
});
