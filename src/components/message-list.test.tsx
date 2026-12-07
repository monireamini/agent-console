import { fireEvent, render, screen } from "@testing-library/react";
import type { ChatMessage } from "@/lib/chat/chat-store";
import { MessageList } from "./message-list";

const question: ChatMessage = { id: "u1", role: "user", text: "Hi" };

function answer(text: string): ChatMessage {
  return { id: "a1", role: "assistant", text, status: "streaming" };
}

// jsdom does no layout, so every size is 0. We fake the numbers that auto-scroll reads:
// a content of 1000 px in a box of 200 px. The reader is at the bottom at scrollTop 800.
function fakeLayout(element: HTMLElement) {
  let top = 800;
  Object.defineProperty(element, "scrollHeight", { configurable: true, value: 1000 });
  Object.defineProperty(element, "clientHeight", { configurable: true, value: 200 });
  Object.defineProperty(element, "scrollTop", {
    configurable: true,
    get: () => top,
    set: (value: number) => {
      top = value;
    },
  });
}

describe("MessageList", () => {
  it("shows an empty state when there are no messages", () => {
    render(<MessageList messages={[]} />);

    expect(screen.getByText("Ask the agent anything")).toBeInTheDocument();
    expect(screen.queryByRole("log")).not.toBeInTheDocument();
  });

  it("shows the messages in order inside a log", () => {
    render(<MessageList messages={[question, answer("Hello")]} />);

    const log = screen.getByRole("log", { name: /conversation/i });
    expect(log).toBeInTheDocument();
    expect(screen.getAllByRole("article").map((item) => item.getAttribute("aria-label"))).toEqual([
      "You",
      "Agent",
    ]);
  });

  it("keeps the view pinned to the bottom while tokens arrive", () => {
    const { rerender } = render(<MessageList messages={[question, answer("Hel")]} />);
    const log = screen.getByRole("log");
    fakeLayout(log);

    rerender(<MessageList messages={[question, answer("Hello")]} />);

    expect(log.scrollTop).toBe(1000);
  });

  it("does not pull the reader down after they scrolled up", () => {
    const { rerender } = render(<MessageList messages={[question, answer("Hel")]} />);
    const log = screen.getByRole("log");
    fakeLayout(log);

    log.scrollTop = 100;
    fireEvent.scroll(log);
    rerender(<MessageList messages={[question, answer("Hello")]} />);

    expect(log.scrollTop).toBe(100);
  });

  it("scrolls down for a new message even if the reader had scrolled up", () => {
    const { rerender } = render(<MessageList messages={[question, answer("Hel")]} />);
    const log = screen.getByRole("log");
    fakeLayout(log);

    log.scrollTop = 100;
    fireEvent.scroll(log);
    rerender(
      <MessageList
        messages={[question, answer("Hello"), { id: "u2", role: "user", text: "Next question" }]}
      />,
    );

    expect(log.scrollTop).toBe(1000);
  });
});
