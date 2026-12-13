import { render, screen } from "@testing-library/react";
import type { AssistantMessage } from "@/lib/chat/chat-store";
import { MessageItem } from "./message-item";

function assistant(overrides: Partial<AssistantMessage> = {}): AssistantMessage {
  return { id: "a1", role: "assistant", text: "", status: "done", ...overrides };
}

describe("MessageItem", () => {
  it("shows a user message as text", () => {
    render(<MessageItem message={{ id: "u1", role: "user", text: "Hello agent" }} />);

    expect(screen.getByRole("article", { name: "You" })).toHaveTextContent("Hello agent");
  });

  it("shows a finished agent answer without any status line", () => {
    render(<MessageItem message={assistant({ text: "All done" })} />);

    expect(screen.getByRole("article", { name: "Agent" })).toHaveTextContent("All done");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByText("Stopped")).not.toBeInTheDocument();
  });

  it("shows Thinking while the first token has not arrived", () => {
    render(<MessageItem message={assistant({ status: "streaming" })} />);

    expect(screen.getByText("Thinking…")).toBeInTheDocument();
  });

  it("hides the dots from screen readers", () => {
    const { container } = render(<MessageItem message={assistant({ status: "streaming" })} />);

    expect(container.querySelector('[aria-hidden="true"]')?.children).toHaveLength(3);
  });

  it("replaces Thinking with the text once tokens arrive", () => {
    render(<MessageItem message={assistant({ status: "streaming", text: "Hel" })} />);

    expect(screen.getByText("Hel")).toBeInTheDocument();
    expect(screen.queryByText("Thinking…")).not.toBeInTheDocument();
  });

  it("keeps the partial text and says Stopped when the user stopped the answer", () => {
    render(<MessageItem message={assistant({ status: "stopped", text: "Partial" })} />);

    expect(screen.getByText("Partial")).toBeInTheDocument();
    expect(screen.getByText("Stopped")).toBeInTheDocument();
  });

  it("shows the error message as an alert", () => {
    render(
      <MessageItem message={assistant({ status: "error", errorMessage: "The agent failed." })} />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("The agent failed.");
  });

  it("falls back to a generic error message", () => {
    render(<MessageItem message={assistant({ status: "error" })} />);

    expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong.");
  });
});
