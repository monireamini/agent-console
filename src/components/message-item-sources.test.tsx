import { render, screen } from "@testing-library/react";
import type { AssistantMessage, TraceStep } from "@/lib/chat/chat-store";
import { MessageItem } from "./message-item";

const searched: TraceStep = {
  stepId: "s1",
  agent: "worker",
  label: "Searching the documents",
  status: "done",
  toolCalls: [
    {
      callId: "c1",
      name: "search_docs",
      args: { query: "stop" },
      status: "success",
      sources: [{ id: "a#one", title: "A › One", snippet: "First snippet.", score: 2 }],
    },
  ],
};

function assistant(text: string): AssistantMessage {
  return { id: "a1", role: "assistant", text, status: "streaming", steps: [searched] };
}

describe("MessageItem with sources", () => {
  it("lists the sources of the search under the answer", () => {
    render(<MessageItem message={assistant("It stops. [1]")} />);

    expect(screen.getByRole("list", { name: "Sources" })).toHaveTextContent("A › One");
    expect(screen.getByRole("button", { name: "Show source 1" })).toBeInTheDocument();
  });

  it("shows no list before the answer has text", () => {
    render(<MessageItem message={assistant("")} />);

    expect(screen.queryByRole("list", { name: "Sources" })).not.toBeInTheDocument();
  });
});
