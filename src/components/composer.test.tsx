import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Composer } from "./composer";

describe("Composer", () => {
  it("keeps the send button disabled until there is text", async () => {
    const user = userEvent.setup();
    render(<Composer />);
    const send = screen.getByRole("button", { name: /send/i });

    expect(send).toBeDisabled();

    await user.type(screen.getByRole("textbox", { name: /message/i }), "hello");

    expect(send).toBeEnabled();
  });

  it("clears the box after sending", async () => {
    const user = userEvent.setup();
    render(<Composer />);
    const box = screen.getByRole("textbox", { name: /message/i });

    await user.type(box, "hello");
    await user.click(screen.getByRole("button", { name: /send/i }));

    expect(box).toHaveValue("");
    expect(screen.getByRole("button", { name: /send/i })).toBeDisabled();
  });

  it("shows how many characters were typed", async () => {
    const user = userEvent.setup();
    render(<Composer />);

    await user.type(screen.getByRole("textbox", { name: /message/i }), "hello");

    expect(screen.getByText("5 characters")).toBeInTheDocument();
  });
});
