import type { ComponentProps } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Composer } from "./composer";

function setup(props: Partial<ComponentProps<typeof Composer>> = {}) {
  const user = userEvent.setup();
  const onSend = jest.fn();
  const onStop = jest.fn();
  render(<Composer isStreaming={false} onSend={onSend} onStop={onStop} {...props} />);
  const box = screen.getByRole("textbox", { name: /message/i });
  return { user, onSend, onStop, box };
}

describe("Composer", () => {
  it("keeps the send button disabled until there is text", async () => {
    const { user, box } = setup();
    const send = screen.getByRole("button", { name: /send/i });

    expect(send).toBeDisabled();

    await user.type(box, "hello");

    expect(send).toBeEnabled();
  });

  it("sends the text and clears the box", async () => {
    const { user, onSend, box } = setup();

    await user.type(box, "hello");
    await user.click(screen.getByRole("button", { name: /send/i }));

    expect(onSend).toHaveBeenCalledWith("hello");
    expect(box).toHaveValue("");
  });

  it("shows the character count only near the limit", () => {
    const { box } = setup();

    fireEvent.change(box, { target: { value: "hello" } });
    expect(screen.queryByText(/\/ 4000/)).not.toBeInTheDocument();

    fireEvent.change(box, { target: { value: "a".repeat(3500) } });
    expect(screen.getByText("3500 / 4000")).toBeInTheDocument();
  });

  it("makes the box as tall as its text", () => {
    const { box } = setup();
    // jsdom has no layout, so the content height is faked.
    Object.defineProperty(box, "scrollHeight", { configurable: true, value: 72 });

    fireEvent.change(box, { target: { value: "one\ntwo\nthree" } });

    expect(box.style.height).toBe("72px");
  });

  it("sends on Enter", async () => {
    const { user, onSend, box } = setup();

    await user.type(box, "hello{Enter}");

    expect(onSend).toHaveBeenCalledWith("hello");
  });

  it("adds a new line on Shift+Enter instead of sending", async () => {
    const { user, onSend, box } = setup();

    await user.type(box, "a{Shift>}{Enter}{/Shift}b");

    expect(onSend).not.toHaveBeenCalled();
    expect(box).toHaveValue("a\nb");
  });

  it("shows Stop instead of Send while streaming", async () => {
    const { user, onSend, onStop } = setup({ isStreaming: true });

    expect(screen.queryByRole("button", { name: /send/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /stop/i }));

    expect(onStop).toHaveBeenCalledTimes(1);
    expect(onSend).not.toHaveBeenCalled();
  });

  it("does not send on Enter while streaming", async () => {
    const { user, onSend, box } = setup({ isStreaming: true });

    await user.type(box, "hello{Enter}");

    expect(onSend).not.toHaveBeenCalled();
  });
});
