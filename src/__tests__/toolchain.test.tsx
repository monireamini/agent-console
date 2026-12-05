import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";

function Counter() {
  const [count, setCount] = useState(0);

  return (
    <button type="button" onClick={() => setCount((value) => value + 1)}>
      Clicked {count} times
    </button>
  );
}

describe("test toolchain", () => {
  it("renders a client component and reacts to a click", async () => {
    const user = userEvent.setup();
    render(<Counter />);

    await user.click(screen.getByRole("button", { name: /clicked 0 times/i }));

    expect(screen.getByRole("button", { name: /clicked 1 times/i })).toBeInTheDocument();
  });
});
