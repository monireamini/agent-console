import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AssistantMessage } from "@/lib/chat/chat-store";
import { MessageItem } from "./message-item";

function assistant(overrides: Partial<AssistantMessage>): AssistantMessage {
  return { id: "a1", role: "assistant", text: "", status: "done", ...overrides };
}

const failed = assistant({ status: "error", errorMessage: "Boom.", requestId: "req-9" });

describe("MessageItem retries", () => {
  it("shows the request id and calls onRetry", async () => {
    const onRetry = jest.fn();
    const user = userEvent.setup();
    render(<MessageItem message={failed} onRetry={onRetry} />);

    await user.click(screen.getByRole("button", { name: "Retry" }));

    expect(screen.getByText("Request id: req-9")).toBeInTheDocument();
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("has no Retry button without onRetry", () => {
    render(<MessageItem message={failed} />);

    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
  });

  it("says that it is retrying", () => {
    render(<MessageItem message={assistant({ status: "streaming", attempts: 2 })} />);

    expect(screen.getByText("Retrying…")).toBeInTheDocument();
  });

  it("says on which attempt the answer arrived", () => {
    render(<MessageItem message={assistant({ text: "Hi", attempts: 2 })} />);

    expect(screen.getByText("Answered on attempt 2")).toBeInTheDocument();
  });
});
